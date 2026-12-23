import type { Locator, Page } from '@playwright/test';
import { DEFAULT_SETTINGS } from '../../apps/server/src/settings.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

/** The rows of cards on the board. They are gone as soon as the last card has been turned over. */
const cardsOn = (page: Page): Locator => page.locator('.board [aria-hidden=true] i');
/** The board keeps squares that it does not need at the moment, but hides them. */
const markedKings = (page: Page): Locator => page.locator('cg-board square.king-start').filter({ visible: true });

/** Stops the page's timers, so that the cards stay until the test lets the time go on. */
const stopTime = async ({ page }: Player): Promise<void> => {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
};

test('online, only the opponent’s setup is turned over, and only once', async ({ gameServer, newPlayer }) => {
  await gameServer.start({ lookMs: DEFAULT_SETTINGS.lookMs });
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await boris.submitSetup('NRKBBQRN');
  await anna.button('Classical').click();
  await expect(cardsOn(anna.page)).toHaveCount(0);
  await stopTime(anna);
  await anna.button('Ready').click();
  await expect(cardsOn(anna.page)).toHaveCount(8);
  await anna.page.clock.runFor(1000);
  await expect(cardsOn(anna.page)).toHaveCount(0);
  await expect(markedKings(anna.page)).toHaveCount(2);
  await expect(anna.text('White’s clock starts in')).toBeVisible();

  // White's clock has not started, but this page comes too late for the reveal.
  await boris.page.reload();
  await expect(boris.text('White’s clock starts in')).toBeVisible();
  await expect(markedKings(boris.page)).toHaveCount(2);
  expect(await cardsOn(boris.page).count()).toBe(0);

  await expect(boris.text(/^(Your move|Anna is thinking)$/)).toBeVisible({ timeout: 15_000 });
  await expect(markedKings(boris.page)).toHaveCount(0);
});

test('against the computer, its setup is not on the page before and is turned over once', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await anna.startAgainstComputer({ level: 1 });
  await page.getByRole('radio', { name: 'White' }).check();
  await anna.button('Classical').click();
  await expect(page.locator('piece.black')).toHaveCount(0);
  await stopTime(anna);
  await anna.button('Ready').click();
  await expect(cardsOn(page)).toHaveCount(8);
  await page.clock.resume();
  await expect(cardsOn(page)).toHaveCount(0);
  await expect(markedKings(page)).toHaveCount(2);

  await page.reload();
  await expect(anna.text('Your move')).toBeVisible();
  expect(await cardsOn(page).count()).toBe(0);
  await anna.move('e2', 'e4');
  await expect(markedKings(page)).toHaveCount(0);
});

test('on one device, both setups are turned over, and nobody has to wait for it', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  await players.page.goto('/');
  await players.option('Same device').check();
  await players.button('Start').click();
  await players.submitClassicalSetup();
  await players.button('Classical').click();
  await stopTime(players);
  await players.button('Ready').click();
  await expect(cardsOn(players.page)).toHaveCount(16);
  await players.press('e2', 'e4');
  await players.page.clock.runFor(100);
  await expect(cardsOn(players.page)).toHaveCount(0);
  await expect(players.button('e4')).toBeVisible();
});

test('whoever wants less motion sees the pieces at once', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris', { reducedMotion: 'reduce' });
  await players.page.goto('/');
  await players.option('Same device').check();
  await players.button('Start').click();
  await players.submitClassicalSetup();
  await players.button('Classical').click();
  await stopTime(players);
  await players.button('Ready').click();
  await expect(cardsOn(players.page)).toHaveCount(16);
  await expect(cardsOn(players.page).first()).toBeHidden();
});
