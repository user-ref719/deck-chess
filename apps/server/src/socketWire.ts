import type { ServerMessage } from './protocol.ts';
import type { CloseReason } from './seat.ts';
import type { Session, Wire } from './session.ts';

/** The parts of a `ws` WebSocket that the server uses. */
export interface Socket {
  send(text: string): void;
  close(code: number, reason: string): void;
  terminate(): void;
  ping(): void;
  on(event: 'message', listener: (data: { toString(): string }, isBinary: boolean) => void): void;
  on(event: 'close' | 'pong', listener: () => void): void;
}

/** 4000 and above are free for applications; the browser must not reconnect after 4000. */
const CLOSE_CODES: Record<CloseReason, number> = { tooManyMessages: 1008, replaced: 4000, roomClosed: 4001 };

const NOT_A_MESSAGE = '';

/** Pings do not reach the code of a web page, so the browser gets a message of its own to watch for. */
const HEARTBEAT = JSON.stringify({ type: 'heartbeat' } satisfies ServerMessage);

/** Pings regularly: a phone that loses its network does not close the connection by itself. */
const dropWhenSilent = (socket: Socket, heartbeatMs: number): void => {
  let answered = true;
  const heartbeat = setInterval(() => {
    if (!answered) return socket.terminate();
    answered = false;
    socket.ping();
    socket.send(HEARTBEAT);
  }, heartbeatMs);
  socket.on('pong', () => {
    answered = true;
  });
  socket.on('close', () => clearInterval(heartbeat));
};

export const connectSocket = (socket: Socket, heartbeatMs: number, openSession: (wire: Wire) => Session): void => {
  const session = openSession({
    send: text => socket.send(text),
    close: reason => socket.close(CLOSE_CODES[reason], reason),
  });
  socket.on('message', (data, isBinary) => session.receive(isBinary ? NOT_A_MESSAGE : data.toString()));
  socket.on('close', () => session.disconnected());
  dropWhenSilent(socket, heartbeatMs);
};
