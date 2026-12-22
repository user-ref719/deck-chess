import type { Color } from 'rules';
import { type RunningServer, startServer } from '../../apps/server/src/server.ts';
import type { Settings } from '../../apps/server/src/settings.ts';
import { GAME_SERVER_PORT, SITE_URL } from './addresses.ts';

/** The real server, which a test can stop and start like the host of the site does. */
export class GameServer {
  #running: RunningServer | undefined;

  /** The room's creator plays White in the first game, unless the test wants it otherwise. */
  async start(settings: Partial<Settings> = {}, creatorColor: Color = 'white'): Promise<void> {
    this.#running = await startServer(GAME_SERVER_PORT, '127.0.0.1', {
      databasePath: ':memory:',
      webUrl: SITE_URL,
      logTo: { write: () => {} },
      settings: { lookMs: 1000, ...settings },
      pickColor: () => creatorColor,
    });
  }

  async stop(): Promise<void> {
    await this.#running?.close();
    this.#running = undefined;
  }
}
