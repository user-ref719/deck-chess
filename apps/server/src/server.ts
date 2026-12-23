import websocket from '@fastify/websocket';
import Fastify from 'fastify';
import type { Color } from 'rules';
import { withoutMessage } from './errorLog.ts';
import { GameArchive } from './gameArchive.ts';
import { Lobby } from './lobby.ts';
import { randomColor } from './randomness.ts';
import type { RoomServices } from './room.ts';
import { Session } from './session.ts';
import { DEFAULT_SETTINGS, type Settings } from './settings.ts';
import { connectSocket } from './socketWire.ts';
import { systemTime, type Time } from './time.ts';

export interface ServerOptions {
  databasePath: string;
  /** Address of the web app; invite links lead there. */
  webUrl: string;
  /** Receives every log line; by default they go to the terminal. */
  logTo?: { write(line: string): void };
  settings?: Partial<Settings>;
  time?: Time;
  pickColor?: () => Color;
}

export interface RunningServer {
  port: number;
  lobby: Lobby;
  close(): Promise<void>;
}

const inviteLinks = (webUrl: string): RoomServices['inviteLink'] => {
  const base = new URL(webUrl);
  return (roomId, { setupMinutes }) => {
    const link = new URL(base);
    link.searchParams.set('room', roomId);
    // So that invited players know before they join how long they will have.
    if (setupMinutes > 1) link.searchParams.set('build', String(setupMinutes));
    return link.href;
  };
};

export const startServer = async (port: number, host: string, options: ServerOptions): Promise<RunningServer> => {
  const settings = { ...DEFAULT_SETTINGS, ...options.settings };
  const app = Fastify({ logger: options.logTo ? { stream: options.logTo } : true });
  const reportError = (error: unknown): void => app.log.error(withoutMessage(error));
  const archive = new GameArchive(options.databasePath);
  const lobby = new Lobby({
    time: options.time ?? systemTime(reportError),
    settings,
    archive,
    pickColor: options.pickColor ?? randomColor,
    inviteLink: inviteLinks(options.webUrl),
    reportError,
  });

  // Before the WebSocket plugin adds its own hook, which closes the connections without a reason.
  app.addHook('preClose', async () => lobby.close());
  await app.register(websocket, {
    options: { maxPayload: settings.maxMessageBytes },
    // Broken connections are normal: the WebSocket library closes them by itself.
    errorHandler: () => {},
  });
  // The web app comes from another address and may only read the answer if this header allows it.
  // It is asked all the time, so ordinary requests are not logged.
  app.get('/health', { logLevel: 'warn' }, (_request, reply) =>
    reply.header('access-control-allow-origin', '*').send({ status: 'ok' }),
  );
  app.get('/ws', { websocket: true }, socket => {
    connectSocket(socket, settings.heartbeatMs, wire => new Session(lobby, wire));
  });
  app.addHook('onClose', async () => archive.close());

  await app.listen({ port, host });
  return {
    port: app.addresses()[0]?.port ?? port,
    lobby,
    close: () => app.close(),
  };
};
