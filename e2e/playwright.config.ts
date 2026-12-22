import { defineConfig } from '@playwright/test';
import { GAME_SERVER_PORT, SITE_PORT, SITE_URL } from './support/addresses.ts';

export default defineConfig({
  testDir: 'tests',
  // Every test starts the game server itself, always at the address that the site was built with.
  workers: 1,
  timeout: 60_000,
  forbidOnly: true,
  reporter: 'list',
  use: { baseURL: SITE_URL },
  webServer: {
    command: `pnpm --filter web exec vite build --outDir ../../e2e/dist --emptyOutDir && pnpm --filter web exec vite preview --outDir ../../e2e/dist --port ${SITE_PORT} --strictPort`,
    url: SITE_URL,
    env: { VITE_SERVER_URL: `http://localhost:${GAME_SERVER_PORT}` },
  },
});
