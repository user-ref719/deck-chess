import type { ClientMessage, ServerMessage } from 'server/protocol';
import { Alarm } from './alarm.ts';
import type { Network, Socket } from './network.ts';

/**
 * Before the first connection: `connecting`, then `waking` if the server takes long to answer and
 * `unreachable` if it takes longer than waking up explains. Afterwards: `connected` or `lost`.
 * In every state but `connected` the connection keeps trying by itself.
 */
export type LinkStatus = 'connecting' | 'waking' | 'unreachable' | 'connected' | 'lost';

export type EndOfConnection = 'replaced' | 'roomClosed';

export interface ConnectionEvents {
  /** Called again after every reconnection. */
  opened(): void;
  received(message: ServerMessage): void;
  statusChanged(): void;
  /** The server does not want this page back, so the connection has stopped trying. */
  ended(reason: EndOfConnection): void;
}

const SECOND = 1000;
const SLOW_ANSWER_MS = 2.5 * SECOND;
const UNREACHABLE_MS = 150 * SECOND;
const OPEN_TIMEOUT_MS = 10 * SECOND;
/** The server sends a heartbeat every 15 seconds. */
const SILENCE_MS = 40 * SECOND;
const SUSPICIOUS_SILENCE_MS = 20 * SECOND;
export const KEEPALIVE_MS = 4 * 60 * SECOND;
const RETRY_DELAYS_MS = [0.5 * SECOND, SECOND, 2 * SECOND, 4 * SECOND];
const LONGEST_RETRY_DELAY_MS = 8 * SECOND;

/** The codes with which the server closes a connection for good. */
const FINAL_CLOSE_CODES: ReadonlyMap<number, EndOfConnection> = new Map([
  [4000, 'replaced'],
  [4001, 'roomClosed'],
]);

/** The line to the server while the page is in a room. It wakes the server and repairs itself. */
export class Connection {
  readonly #network: Network;
  readonly #events: ConnectionEvents;
  readonly #retry: Alarm;
  readonly #patience: Alarm;
  readonly #silence: Alarm;
  readonly #keepalive: Alarm;
  #status: LinkStatus = 'connecting';
  #socket: Socket | undefined;
  #failures = 0;
  #lastHeardAt = 0;
  #isClosed = false;

  constructor(network: Network, events: ConnectionEvents) {
    this.#network = network;
    this.#events = events;
    this.#retry = new Alarm(network);
    this.#patience = new Alarm(network);
    this.#silence = new Alarm(network);
    this.#keepalive = new Alarm(network);
  }

  get status(): LinkStatus {
    return this.#status;
  }

  open(): void {
    this.#patience.set(SLOW_ANSWER_MS, () => this.#admitThatServerSleeps());
    void this.#connect();
  }

  /** Does nothing without a connection: after reconnecting, the server tells how things stand. */
  send(message: ClientMessage): void {
    if (this.#status === 'connected') this.#socket?.send(JSON.stringify(message));
  }

  /** To be called when the page wakes up or the network returns: timers may have slept meanwhile. */
  check(): void {
    if (this.#isClosed) return;
    const silentFor = this.#network.now() - this.#lastHeardAt;
    if (this.#status === 'connected' && silentFor > SUSPICIOUS_SILENCE_MS) this.#lose();
    if (this.#retry.isSet) {
      this.#retry.cancel();
      void this.#connect();
    }
  }

  close(): void {
    this.#isClosed = true;
    for (const alarm of [this.#retry, this.#patience, this.#silence, this.#keepalive]) alarm.cancel();
    this.#socket?.close();
    this.#socket = undefined;
  }

  async #connect(): Promise<void> {
    try {
      await this.#network.checkServer();
    } catch {
      if (this.#isClosed) return;
      if (this.#status === 'connecting') this.#admitThatServerSleeps();
      this.#retryLater();
      return;
    }
    if (!this.#isClosed) this.#openSocket();
  }

  #openSocket(): void {
    this.#silence.set(OPEN_TIMEOUT_MS, () => this.#lose());
    this.#socket = this.#network.openSocket({
      opened: () => {
        this.#patience.cancel();
        this.#listen();
        this.#keepAwake();
        this.#setStatus('connected');
        this.#events.opened();
      },
      received: text => {
        this.#failures = 0;
        this.#listen();
        this.#events.received(JSON.parse(text));
      },
      closed: code => {
        const reason = FINAL_CLOSE_CODES.get(code);
        if (!reason) return this.#lose();
        this.close();
        this.#events.ended(reason);
      },
    });
  }

  #listen(): void {
    this.#lastHeardAt = this.#network.now();
    this.#silence.set(SILENCE_MS, () => this.#lose());
  }

  #keepAwake(): void {
    this.#keepalive.set(KEEPALIVE_MS, () => {
      this.send({ type: 'keepalive' });
      this.#keepAwake();
    });
  }

  #lose(): void {
    this.#silence.cancel();
    this.#keepalive.cancel();
    this.#socket?.close();
    this.#socket = undefined;
    this.#retryLater();
    if (this.#status === 'connected') this.#setStatus('lost');
  }

  #retryLater(): void {
    this.#retry.set(RETRY_DELAYS_MS[this.#failures] ?? LONGEST_RETRY_DELAY_MS, () => void this.#connect());
    this.#failures += 1;
  }

  #admitThatServerSleeps(): void {
    this.#patience.set(UNREACHABLE_MS, () => this.#setStatus('unreachable'));
    this.#setStatus('waking');
  }

  #setStatus(status: LinkStatus): void {
    if (this.#status === status) return;
    this.#status = status;
    this.#events.statusChanged();
  }
}
