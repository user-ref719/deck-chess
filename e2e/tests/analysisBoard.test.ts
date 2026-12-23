import { devices, type Page } from '@playwright/test';
import { EngineWatch, expectNoEngine } from '../support/engine.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

const movesOf = (page: Page) => page.getByRole('group', { name: 'Moves', exact: true });
const linesOn = (page: Page) => page.getByRole('list', { name: 'Best continuations' }).getByRole('listitem');
const shownMove = (page: Page) => movesOf(page).locator('[aria-current]');

const openText = async (player: Player, text: string): Promise<void> => {
  await player.page.goto('/');
  await player.button(/Analysis board/).click();
  await player.page.getByLabel('FEN or PGN').fill(text);
  await player.button('Open the position or game').click();
};

test('two setups are tried out with variations, the engine helps and can be switched off', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna', PHONE);
  const { page } = anna;
  await page.goto('/');
  await anna.button(/Analysis board/).tap();
  await page.getByLabel('White', { exact: true }).fill('RNBQKBNR');
  await page.getByLabel('Black', { exact: true }).fill('BKNNQBR');
  await anna.button('Open the setups').tap();
  await expect(anna.text('Black’s setup: This is not a setup code.')).toBeVisible();
  await page.getByLabel('Black', { exact: true }).fill('bknnqbrr');
  await anna.button('Open the setups').tap();

  await test.step('score, bar and three continuations appear; one can be played', async () => {
    await expect(linesOn(page)).toHaveCount(3);
    await expect(page.getByRole('img', { name: /^Evaluation: / })).toBeVisible();
    const line = linesOn(page).first().getByRole('button');
    await line.tap();
    await expect(shownMove(page)).toHaveCount(1);
    await expect(shownMove(page)).toHaveText(/^\s*1\.\s*\S+\s*$/);
  });

  await test.step('both sides are moved, and another move becomes a variation', async () => {
    await anna.button('Go to the start').tap();
    await anna.press('a2', 'a4');
    await expect(shownMove(page)).toHaveText(/a4/);
    await anna.press('h7', 'h5');
    await expect(shownMove(page)).toHaveText(/h5/);
    await anna.button('One move back').tap();
    await anna.press('h7', 'h6');
    await expect(shownMove(page)).toHaveText(/h6/);
    await expect(movesOf(page)).toContainText(/\(\s*1…\s*h6\s*\)/);
    await expect(movesOf(page)).toContainText('h5');
  });

  await test.step('on the phone nothing is wider than the screen, and the sound switch lies on nothing', async () => {
    expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
    const [sound, board] = [await anna.button('Turn sounds off').boundingBox(), await page.locator('cg-board').boundingBox()];
    // Less than a pixel is only rounding.
    expect((sound?.y ?? 0) + (sound?.height ?? 0)).toBeLessThan((board?.y ?? 0) + 1);
  });

  await test.step('switched off, the engine is gone, also after a reload', async () => {
    await page.getByRole('switch', { name: 'Engine' }).tap();
    await expectNoEngine(page);
    await expect(page).toHaveURL(/moves=a2a4\.h7h6/);
    await page.reload();
    await expect(shownMove(page)).toHaveText(/h6/);
    await expect(page.getByRole('switch', { name: 'Engine' })).not.toBeChecked();
    await expectNoEngine(page);
  });
});

test('a link shows somebody else the same position from the same side', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna', { permissions: ['clipboard-read', 'clipboard-write'] });
  await openText(anna, '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 *');
  for (let count = 0; count < 3; count += 1) await anna.page.keyboard.press('ArrowRight');
  await expect(shownMove(anna.page)).toHaveText(/Nf3/);
  await anna.button('Flip the board').click();
  await anna.button('Copy link').click();
  await expect(anna.button('Copied ✓')).toBeVisible();
  const link = await anna.page.evaluate(() => navigator.clipboard.readText());
  await anna.button('Copy FEN').click();
  await expect.poll(() => anna.page.evaluate(() => navigator.clipboard.readText())).toMatch(/^rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3\/5N2\//);

  const boris = await newPlayer('Boris');
  await boris.page.goto(link);
  await expect(shownMove(boris.page)).toHaveText(/Nf3/);
  await expect(boris.page.locator('.cg-wrap.orientation-black')).toBeVisible();
  await expect.poll(() => boris.piecesOnBoard()).toContain('f3');
  // The rest of the line can be looked at as well.
  await boris.page.keyboard.press('ArrowDown');
  await expect(shownMove(boris.page)).toHaveText(/Bc5/);
  await boris.page.goto('/?analysis=oops');
  await expect(boris.text('This link is damaged.')).toBeVisible();
});

test('a finished game opens on the analysis board in a new tab', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  await players.startOnOneDevice({ setups: ['RNBQKBNR', 'RKBQNBNR'] });
  await players.moveInTurns([['e2', 'e4'], ['e7', 'e5'], ['d2', 'd4']]);
  await players.resign();
  await players.button('One move back').click();
  const opening = players.page.waitForEvent('popup');
  await players.page.getByRole('link', { name: 'Analyse' }).click();
  const board = await opening;
  await expect(shownMove(board)).toHaveText(/e5/);
  await expect(movesOf(board)).toContainText('d4');
  await expect(linesOn(board)).toHaveCount(3);
  await expect(players.button('Rematch')).toBeVisible();
});

test('mate is shown as such, and the engine has nothing more to say', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  await openText(anna, 'k7/8/1K6/8/8/8/8/7R w - - 0 1');
  await expect(anna.page.getByRole('img', { name: 'Evaluation: #1' })).toBeVisible();
  await anna.press('h1', 'h8');
  await expect(anna.text('Checkmate · White wins')).toBeVisible();
  await expect(anna.page.getByRole('img', { name: 'Evaluation: #', exact: true })).toBeVisible();
  await expect(shownMove(anna.page)).toHaveText(/Rh8#/);
});

test('fair play: during an online game the analysis board is closed; afterwards it is as before', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  const other = await anna.openTab();
  await openText(other, '1. d4 d5 *');
  await other.press('g1', 'f3');
  await expect(linesOn(other.page)).toHaveCount(3);
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await expect(other.text('Until it is over the analysis board is closed.')).toBeVisible();

  const expectClosed = async ({ page }: Player): Promise<void> => {
    await expect(page.getByRole('link', { name: 'Back to the game' })).toBeVisible();
    await expect(page.locator('cg-board')).toHaveCount(0);
    await expectNoEngine(page);
  };
  await expectClosed(other);

  await test.step('neither the home screen nor a link leads around it', async () => {
    const third = await anna.openTab();
    const engine = new EngineWatch(third.page);
    await third.page.goto('/');
    await third.button(/Analysis board/).click();
    await expectClosed(third);
    await third.page.goto('/?analysis=4k3/8/8/8/8/8/8/4K2R_w_H_-_0_1');
    await expectClosed(third);
    expect(engine.activity).toEqual({ downloads: 0, starts: 0 });
  });

  await anna.move('e2', 'e4');
  await expectClosed(other);
  await boris.resign();
  await expect(shownMove(other.page)).toHaveText(/Nf3/);
  // The variation that was tried before the game is still there.
  await expect(movesOf(other.page)).toContainText(/1\.\s*d4\s*\(\s*1\.\s*Nf3\s*\)\s*1…\s*d5/);
  await expect(linesOn(other.page)).toHaveCount(3);
});
