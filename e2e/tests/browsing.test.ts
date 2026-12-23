import { devices, type Page } from '@playwright/test';
import { heardOn, listenTo } from '../support/hearing.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

const movesOf = (page: Page) => page.getByRole('list', { name: 'Moves' });

/** The move is highlighted in the list; without one it is the start of the game. */
const expectShown = async (page: Page, san: string | undefined): Promise<void> => {
  const highlighted = movesOf(page).locator('[aria-current]');
  if (san === undefined) await expect(highlighted).toHaveCount(0);
  else await expect(highlighted).toHaveText(san);
};

const expectPieceOn = async (player: Player, square: string, isThere = true): Promise<void> => {
  await expect.poll(async () => (await player.piecesOnBoard()).includes(square)).toBe(isThere);
};

test('during an online game a player looks back while clocks and buttons go on', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris', PHONE)];
  for (const { page } of [anna, boris]) await listenTo(page);
  await boris.join(await anna.createRoom());
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await anna.move('e2', 'e4');
  await boris.move('d7', 'd5');
  await expectShown(anna.page, 'd5');

  await test.step('nothing can be moved in an earlier position', async () => {
    await anna.page.keyboard.press('ArrowLeft');
    await anna.page.keyboard.press('ArrowLeft');
    await expectShown(anna.page, undefined);
    await expect(anna.text('Earlier position')).toBeVisible();
    await expectPieceOn(anna, 'e2');
    // White is to move here as well as in the latest position.
    await anna.press('d2', 'd4');
    await anna.drag('d2', 'd4');
    await expectPieceOn(anna, 'd2');
    await expect(anna.page.locator('cg-board square.selected:visible')).toHaveCount(0);
    await expect(movesOf(anna.page)).toHaveText(/^1\s*e4\s*d5\s*$/);
  });

  await test.step('the clock and the buttons go on', async () => {
    const clock = anna.page.getByLabel('Clock of Anna');
    const before = await clock.innerText();
    await expect(clock).not.toHaveText(before, { timeout: 3000 });
    await expect(anna.text('Your move')).toBeVisible();
    await anna.button('Offer draw').click();
    await expect(boris.text('Anna offers a draw.')).toBeVisible();
    await expect(anna.text('Earlier position')).toBeVisible();
  });

  await test.step('a lost connection does not bring the board back, an own move is possible after the return', async () => {
    anna.goOffline();
    await expect(anna.text('Connection lost')).toBeVisible();
    anna.goOnline();
    await expect(anna.text('Connection lost')).toBeHidden({ timeout: 15_000 });
    await expect(anna.text('Earlier position')).toBeVisible();
    await anna.page.keyboard.press('ArrowDown');
    await expect(anna.text('Earlier position')).toBeHidden();
    await anna.move('e4', 'd5');
    await expect(movesOf(boris.page)).toContainText('exd5');
  });

  await test.step('on a phone the buttons work too, and the opponent’s move brings the board back', async () => {
    await boris.move('d8', 'd5');
    await boris.button('Go to the start').tap();
    await expectShown(boris.page, undefined);
    await boris.button('One move forward').tap();
    await expectShown(boris.page, 'e4');
    await anna.move('b1', 'c3');
    await expectShown(boris.page, 'Nc3');
    await expect(boris.text('Earlier position')).toBeHidden();
    await expectPieceOn(boris, 'c3');
  });

  await test.step('after the game everything can be looked at, with move sounds only', async () => {
    await boris.resign();
    await expect(anna.text('You won!')).toBeVisible();
    await expect.poll(async () => (await heardOn(anna.page)).at(-1)).toBe('win');
    const heardBefore = (await heardOn(anna.page)).length;
    await movesOf(anna.page).getByRole('button', { name: 'exd5' }).click();
    await expectShown(anna.page, 'exd5');
    await anna.button('One move back').click();
    await anna.button('Go to the start').click();
    // The button has nothing left to do, but the keys still work.
    await anna.page.keyboard.press('ArrowUp');
    await anna.page.keyboard.press('ArrowRight');
    await anna.page.keyboard.press('ArrowDown');
    await expectShown(anna.page, 'Nc3');
    await expect(anna.text('Earlier position')).toBeHidden();
    expect((await heardOn(anna.page)).slice(heardBefore)).toEqual(['capture', 'move', 'move', 'move', 'move']);
  });
});

test('on one device: check and mate are browsed without notification and result', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris', PHONE);
  const { page } = players;
  await listenTo(page);
  await players.startOnOneDevice();
  await players.moveInTurns([['e2', 'e4'], ['f7', 'f6'], ['d1', 'h5']]);
  await expect(movesOf(page)).toContainText('Qh5+');
  await expect.poll(async () => (await heardOn(page)).slice(-2)).toEqual(['move', 'notify']);

  const heardBefore = (await heardOn(page)).length;
  await players.button('One move back').tap();
  await expect(players.text('Earlier position')).toBeVisible();
  await players.press('g7', 'g5');
  await expectShown(page, 'f6');
  await players.button('One move forward').tap();
  await expectShown(page, 'Qh5+');
  expect((await heardOn(page)).slice(heardBefore)).toEqual(['move', 'move']);

  await players.moveInTurns([['g7', 'g6'], ['h5', 'g6'], ['h7', 'g6']]);
  await expect(movesOf(page)).toContainText('hxg6');
  await players.button('Go to the start').tap();
  await players.button('Agree a draw').click();
  await players.button('Yes, draw').click();
  await expect(players.text('Agreement · Draw')).toBeVisible();
  await expectShown(page, undefined);
  await expect(players.text('Earlier position')).toBeHidden();
});

test('claiming a draw with a move first brings the board back', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  await players.startOnOneDevice();
  const roundTrip = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']] as const;
  await players.moveInTurns([...roundTrip, ...roundTrip.slice(0, 3)]);
  await players.page.keyboard.press('ArrowUp');
  await expect(players.text('Earlier position')).toBeVisible();
  await players.button('Claim draw').click();
  await expect(players.text('Earlier position')).toBeHidden();
  await expect(players.text('Choose a highlighted piece')).toBeVisible();
  await players.press('f6', 'g8');
  await expect(players.text('Threefold repetition · Draw')).toBeVisible();
});

test('on a phone the board, the buttons and the pressed move are visible together in a long game', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris', PHONE);
  const { page } = players;
  await players.startOnOneDevice();
  const pawns = [...'abcdefgh'].flatMap(file => [[`${file}2`, `${file}3`], [`${file}7`, `${file}6`]] as const);
  await players.moveInTurns(pawns);
  await expectShown(page, 'h6');
  const isInView = async (san: string): Promise<boolean> => {
    const box = await movesOf(page).getByRole('button', { name: san, exact: true }).boundingBox();
    return box !== null && box.x >= 0 && box.x + box.width <= (page.viewportSize()?.width ?? 0);
  };
  expect(await isInView('h6')).toBe(true);
  expect(await isInView('a3')).toBe(false);
  await players.button('Go to the start').tap();
  await players.button('One move forward').tap();
  await expectShown(page, 'a3');
  expect(await isInView('a3')).toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  const list = await movesOf(page).boundingBox();
  expect((list?.y ?? 0) + (list?.height ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
});
