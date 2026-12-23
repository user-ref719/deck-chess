import { expect, type Page } from '@playwright/test';

/** Notes everything on a page that has to do with the chess engine, from now on. */
export class EngineWatch {
  #downloads = 0;
  #starts = 0;

  constructor(page: Page) {
    page.context().on('request', request => {
      if (/stockfish|engineWorker/i.test(request.url())) this.#downloads += 1;
    });
    page.on('worker', () => (this.#starts += 1));
  }

  /** How often something of the engine was downloaded, by any tab of this browser, and how often it was started here. */
  get activity(): { downloads: number; starts: number } {
    return { downloads: this.#downloads, starts: this.#starts };
  }
}

/** Everything on the page that could tell a player how good a position is. */
export const scoresOn = (page: Page) =>
  page
    .getByRole('img', { name: /evaluation/i })
    .or(page.getByRole('button', { name: /Evaluation graph/ }))
    .or(page.getByText(/Starting position:|(?<!GPL)[+-]\d+\.\d|#-?\d/));

export const expectNoEngine = async (page: Page): Promise<void> => {
  await expect(scoresOn(page)).toHaveCount(0);
  // An engine that has just been ended is still listed for a moment.
  await expect.poll(() => page.workers().length).toBe(0);
};
