import type { ClientMessage, ServerMessage } from '../../src/protocol.ts';
import { type RunningServer, type ServerOptions, startServer } from '../../src/server.ts';
import { lastOf, type MessageOf } from './fakePlayers.ts';

const PATIENCE_MS = 5000;

/** A player who is connected to a real server through a real WebSocket. */
export class OnlinePlayer {
  readonly received: ServerMessage[] = [];
  readonly closed: Promise<number>;
  readonly #socket: WebSocket;
  readonly #opened: Promise<void>;
  #wakeUp: () => void = () => {};

  constructor(port: number) {
    this.#socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.#opened = new Promise(resolve => this.#socket.addEventListener('open', () => resolve()));
    this.closed = new Promise(resolve => this.#socket.addEventListener('close', ({ code }) => resolve(code)));
    this.#socket.addEventListener('message', ({ data }) => {
      this.received.push(JSON.parse(data));
      this.#wakeUp();
    });
  }

  async sendRaw(data: string | Uint8Array<ArrayBuffer>): Promise<void> {
    await this.#opened;
    this.#socket.send(data);
  }

  send(message: Partial<ClientMessage>): Promise<void> {
    return this.sendRaw(JSON.stringify(message));
  }

  /** Waits until `count` messages of this type have arrived in total, and returns the last one. */
  async wait<Type extends ServerMessage['type']>(type: Type, count = 1): Promise<MessageOf<Type>> {
    const deadline = Date.now() + PATIENCE_MS;
    while (this.received.filter(message => message.type === type).length < count) {
      if (Date.now() > deadline) throw new Error(`Waited in vain for ${type}`);
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 100);
        this.#wakeUp = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    return lastOf(this.received, type);
  }

  /** Whether the server still answers this player. */
  async isServed(): Promise<boolean> {
    const errors = this.received.filter(({ type }) => type === 'error').length;
    await this.send({ type: 'room:join', roomId: 'nowhere', playerName: 'Test' });
    const { code } = await this.wait('error', errors + 1);
    return code === 'roomNotFound' || code === 'alreadyInRoom';
  }

  close(): void {
    this.#socket.close();
  }
}

export interface OnlineTest {
  server: RunningServer;
  log: string[];
  connect(): OnlinePlayer;
}

export const withServer = async (
  options: Partial<ServerOptions>,
  body: (online: OnlineTest) => Promise<void>,
): Promise<void> => {
  const log: string[] = [];
  const server = await startServer(0, '127.0.0.1', {
    databasePath: ':memory:',
    webUrl: 'https://example.org/play/',
    logTo: { write: line => void log.push(line) },
    ...options,
  });
  const players: OnlinePlayer[] = [];
  const connect = (): OnlinePlayer => {
    const player = new OnlinePlayer(server.port);
    players.push(player);
    return player;
  };
  try {
    await body({ server, log, connect });
  } finally {
    for (const player of players) player.close();
    await server.close();
  }
};
