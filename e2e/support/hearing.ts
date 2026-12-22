import type { Page } from '@playwright/test';

/** The lengths of the files in apps/web/src/sounds, by which a started sound can be recognised. */
const LENGTHS_MS = { move: 197, capture: 207, win: 946, loss: 988, draw: 974, notify: 120 } as const;

declare global {
  interface Window {
    startedSoundsMs: number[];
  }
}

/** Writes down every sound that the page really starts, from now on and after every reload. */
export const listenTo = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    window.startedSoundsMs = [];
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...when) {
      window.startedSoundsMs.push((this.buffer?.duration ?? 0) * 1000);
      start.apply(this, when);
    };
  });

/** The sounds since the page was loaded. */
export const heardOn = async (page: Page): Promise<string[]> => {
  const lengths = await page.evaluate(() => window.startedSoundsMs);
  return lengths.map(length => {
    const [name] = Object.entries(LENGTHS_MS).find(([, known]) => Math.abs(known - length) < 3) ?? [];
    return name ?? `unknown sound of ${length} ms`;
  });
};
