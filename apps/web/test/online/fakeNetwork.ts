import type { ClientMessage, ServerMessage } from 'server/protocol';
import { FakeTime } from '../../../server/test/support/fakeTime.ts';
import type { Network, Socket, SocketEvents } from '../../src/online/network.ts';

/** Lets promises that are already settled continue. */
const settle = async (): Promise<void> => {
  for (let count = 0; count < 5; count += 1) await Promise.resolve();
};

/** One connection, seen from the server's end. */
export class FakeSocket implements Socket {
  readonly sent: ClientMessage[] = [];
  isClosed = false;
  readonly #events: SocketEvents;

  constructor(events: SocketEvents) {
    this.#events = events;
  }

  send(text: string): void {
    if (this.isClosed) throw new Error('The socket is closed');
    this.sent.push(JSON.parse(text));
  }

  close(): void {
    this.isClosed = true;
  }

  accept(): void {
    this.#events.opened();
  }

  deliver(message: ServerMessage): void {
    this.#events.received(JSON.stringify(message));
  }

  breakOff(code = 1006): void {
    this.isClosed = true;
    this.#events.closed(code);
  }

  sentTypes(): string[] {
    return this.sent.map(({ type }) => type);
  }
}

export class FakeNetwork implements Network {
  readonly sockets: FakeSocket[] = [];
  readonly #time = new FakeTime();
  isServerAwake = true;
  questions = 0;

  now(): number {
    return this.#time.now();
  }

  after(delayMs: number, callback: () => void): () => void {
    return this.#time.after(delayMs, callback);
  }

  async checkServer(): Promise<void> {
    this.questions += 1;
    if (!this.isServerAwake) throw new Error('asleep');
  }

  openSocket(events: SocketEvents): Socket {
    const socket = new FakeSocket(events);
    this.sockets.push(socket);
    return socket;
  }

  get socket(): FakeSocket {
    const socket = this.sockets.at(-1);
    if (!socket) throw new Error('No connection was opened');
    return socket;
  }

  /** Lets time pass in steps, because the page does some of its work only between two timers. */
  async pass(ms: number): Promise<void> {
    const step = 500;
    await settle();
    for (let left = ms; left > 0; left -= step) {
      this.#time.advance(Math.min(step, left));
      await settle();
    }
  }

  /** Time in which no timer runs, as on a phone that sleeps. */
  sleep(ms: number): void {
    this.#time.advanceWithoutAlarms(ms);
  }

  async acceptNext(): Promise<FakeSocket> {
    await settle();
    this.socket.accept();
    return this.socket;
  }
}
