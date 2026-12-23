import { devices, type Page } from '@playwright/test';
import { EngineWatch, expectNoEngine, scoresOn } from '../support/engine.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

const movesOf = (page: Page) => page.getByRole('list', { name: 'Moves' }).getByRole('button');
const analysisOn = (page: Page) => page.getByRole('region', { name: 'Analysis' });

/** Moves of which at least one is legal whatever the computer has played on the first moves. */
const QUIET_MOVES = [['a2', 'a3'], ['h2', 'h3'], ['b2', 'b3'], ['g2', 'g3']] as const;

/** Plays a move with White and returns how long the computer needed for its answer. */
const timeAnswer = async ({ page }: Player, play: () => Promise<void>): Promise<number> => {
  const count = await movesOf(page).count();
  await play();
  await expect(movesOf(page)).toHaveCount(count + 1);
  const start = Date.now();
  await expect(movesOf(page)).toHaveCount(count + 2);
  return Date.now() - start;
};

test('a game against the strongest computer on a phone, without the game server', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna', PHONE);
  const { page } = anna;
  await anna.startAgainstComputer({ level: 8 });
  await page.getByRole('radio', { name: 'White' }).check();
  await anna.submitClassicalSetup();

  await test.step('every answer comes within two seconds, but never at once', async () => {
    for (const [from, to] of QUIET_MOVES) {
      const time = await timeAnswer(anna, () => anna.move(from, to));
      expect(time).toBeGreaterThan(400);
      expect(time).toBeLessThan(2_000);
      await expect(scoresOn(page)).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  });

  await test.step('taking back removes the answer too', async () => {
    await anna.button('Take back').tap();
    await expect(movesOf(page)).toHaveCount(6);
    await expect(anna.text('Your move')).toBeVisible();
  });

  await test.step('a reload leads back into the game, also while the computer is thinking', async () => {
    await anna.move('g2', 'g3');
    await expect(movesOf(page)).toHaveCount(7);
    await page.reload();
    await expect(movesOf(page)).toHaveCount(8);
    await page.goto('/');
    await anna.button('Go on').tap();
    await expect(movesOf(page)).toHaveCount(8);
  });

  await test.step('browsing gives nothing away', async () => {
    await anna.button('One move back').tap();
    await expect(anna.text('Earlier position')).toBeVisible();
    await expect(scoresOn(page)).toHaveCount(0);
  });

  await test.step('after the game there is the analysis, and the other colour is proposed', async () => {
    await anna.resign();
    await expect(anna.text('Resignation · Black wins. You lost.')).toBeVisible();
    await expect(analysisOn(page).getByText('Starting position:')).toBeVisible();
    await anna.button('Rematch').tap();
    await expect(page.getByRole('radio', { name: 'Black' })).toBeChecked();
    await anna.expectScore('Game 2', '0 – 1');
  });
});

test('a series: the king rule holds for both sides, and scores wait until the game is over', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await anna.startAgainstComputer({ level: 6, seriesLength: 4 });
  await expect(page.getByRole('radio', { name: 'White' })).toHaveCount(0);
  await anna.submitClassicalSetup();
  await anna.resign();
  await expect(analysisOn(page).getByText('Starting position:')).toBeVisible();
  await anna.button('Next game').click();
  await expect(anna.button('Classical')).toBeDisabled();
  await expect(anna.text(/can’t put the king on . again/)).toBeVisible();
  await anna.submitSetup('RKBQNBNR');
  await expect(anna.text('Your move')).toBeVisible();
  await expect(scoresOn(page)).toHaveCount(0);

  await anna.button('Leave the series').click();
  await anna.button('Yes, leave').click();
  await expect(page.getByRole('region', { name: 'Summary of the series' })).toBeVisible();
  await anna.button('New match').click();
  await expect(anna.option('Computer')).toBeChecked();
  await expect(anna.button('Play')).toBeVisible();
});

test('without the engine the match waits, and the player can try again', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await page.context().route(/stockfish.*wasm/, route => route.abort());
  await anna.startAgainstComputer({ level: 1 });
  await page.getByRole('radio', { name: 'White' }).check();
  await anna.submitClassicalSetup();
  await anna.move('e2', 'e4');
  await expect(anna.text('The chess engine could not be loaded')).toBeVisible();
  await page.context().unroute(/stockfish.*wasm/);
  await anna.button('Try again').click();
  await expect(movesOf(page)).toHaveCount(2);
});

test('during an online game the computer cannot be played in the same browser', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  const other = await anna.openTab();
  await other.startAgainstComputer({ level: 1 });
  await other.page.getByRole('radio', { name: 'White' }).check();
  await other.submitClassicalSetup();
  await other.move('e2', 'e4');
  await expect(movesOf(other.page)).toHaveCount(2);

  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await anna.move('e2', 'e4');
  const watch = new EngineWatch(other.page);
  for (const open of [async () => {}, async () => void (await other.page.reload())]) {
    await open();
    await expect(other.page.getByRole('link', { name: 'Back to the game' })).toBeVisible();
    await expect(other.page.locator('cg-board')).toHaveCount(0);
    await expectNoEngine(other.page);
  }
  expect(watch.activity.starts).toBe(0);

  await boris.resign();
  await expect(movesOf(other.page)).toHaveCount(2);
});
