import { test as base, type BrowserContextOptions } from '@playwright/test';
import { GameServer } from './gameServer.ts';
import { Player } from './player.ts';

interface Fixtures {
  gameServer: GameServer;
  /** Opens a separate browser for each person, so that they share no storage. */
  newPlayer: (name: string, options?: BrowserContextOptions) => Promise<Player>;
}

export const test = base.extend<Fixtures>({
  gameServer: async ({}, use) => {
    const server = new GameServer();
    await use(server);
    await server.stop();
  },
  newPlayer: async ({ browser }, use) => {
    const contexts: { close(): Promise<void> }[] = [];
    await use(async (name, options = {}) => {
      const context = await browser.newContext(options);
      contexts.push(context);
      return Player.open(await context.newPage(), name);
    });
    for (const context of contexts) await context.close();
  },
});

export { expect } from '@playwright/test';
