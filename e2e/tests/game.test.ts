import { devices } from '@playwright/test';
import { DEFAULT_SETTINGS } from '../../apps/server/src/settings.ts';
import { expect, test } from '../support/test.ts';

const CLIPBOARD = { permissions: ['clipboard-read', 'clipboard-write'] };

test('two players meet, build setups, play a few moves; one resigns and they play again', async ({ gameServer, newPlayer }) => {
  await gameServer.start({ lookMs: DEFAULT_SETTINGS.lookMs });
  const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
  const anna = await newPlayer('Anna', CLIPBOARD);
  const boris = await newPlayer('Boris', phone);

  const inviteLink = await anna.createRoom({ timeControl: '3 + 2' });
  await anna.button('Copy link').click();
  expect(await anna.page.evaluate(() => navigator.clipboard.readText())).toBe(inviteLink);
  await boris.join(inviteLink);

  await expect(anna.text('Boris is still building.')).toBeVisible();
  await expect(anna.page.getByRole('timer')).toHaveText(/^(1:00|0:5\d)$/);
  await boris.submitSetup('BBNNRRQK');
  await expect(anna.text('Boris is ready.')).toBeVisible();
  await anna.submitClassicalSetup();

  await expect(anna.text(/White’s clock starts in 0:\d\d/)).toBeVisible();
  await expect(boris.text('You play Black')).toBeVisible();
  await expect(anna.page.locator('.cg-wrap.orientation-white')).toBeVisible();
  await expect(boris.page.locator('.cg-wrap.orientation-black')).toBeVisible();
  const [wide, visible] = await boris.page.evaluate(() => [document.body.scrollWidth, window.innerWidth]);
  expect(wide).toBeLessThanOrEqual(visible ?? 0);

  await anna.move('e2', 'e4');
  await boris.move('e7', 'e5');
  await anna.move('g1', 'f3');
  await boris.move('c8', 'b6');
  for (const player of [anna, boris]) {
    await expect(player.page.getByRole('list', { name: 'Moves' })).toHaveText(/1\s*e4\s*e5\s*2\s*Nf3\s*Nb6/);
  }

  await boris.button('Offer draw').click();
  await expect(anna.text('Boris offers a draw.')).toBeVisible();
  await anna.button('Resign').click();
  await anna.button('Keep playing').click();
  await anna.button('Resign').click();
  await anna.button('Yes, resign').click();
  await expect(boris.text('0–1')).toBeVisible();
  await expect(boris.text('You won!')).toBeVisible();
  await expect(anna.text('You lost.')).toBeVisible();
  await anna.button('Copy PGN').click();
  expect(await anna.page.evaluate(() => navigator.clipboard.readText())).toContain('1. e4 e5 2. Nf3 Nb6 0-1');

  await anna.button('Rematch').click();
  await boris.button('Accept the rematch').click();
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await expect(anna.text(/White’s clock starts/)).toBeVisible();
  await expect(boris.text(/White’s clock starts/)).toBeVisible();
  await expect(boris.text('You play White')).toBeVisible();
});

test('a draw can be agreed', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await anna.move('e2', 'e4');
  await anna.button('Offer draw').click();
  await boris.button('Accept draw').click();
  for (const player of [anna, boris]) await expect(player.text('Agreement · Draw')).toBeVisible();
});

test('a draw can be claimed after a threefold repetition', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  for (let round = 0; round < 2; round += 1) {
    await anna.move('g1', 'f3');
    await boris.move('g8', 'f6');
    await anna.move('f3', 'g1');
    await boris.move('f6', 'g8');
  }
  await anna.button('Claim draw').click();
  for (const player of [anna, boris]) await expect(player.text('Threefold repetition · Draw')).toBeVisible();
});

test('Black promotes on the far side of the own view of the board', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  const blackMoves = [['a7', 'a5'], ['a5', 'a4'], ['a4', 'a3'], ['a3', 'b2'], ['b2', 'a1']] as const;
  for (const [index, [from, to]] of blackMoves.entries()) {
    await anna.move(index % 2 === 0 ? 'g1' : 'f3', index % 2 === 0 ? 'f3' : 'g1');
    await boris.move(from, to);
  }
  const queen = boris.button('queen');
  const [choice, board] = [await queen.boundingBox(), await boris.page.locator('cg-board').boundingBox()];
  // a1 is Black's upper right corner.
  expect(Math.round((choice?.x ?? 0) - (board?.x ?? 0))).toBe(Math.round(((board?.width ?? 0) * 7) / 8));
  expect(Math.round((choice?.y ?? 0) - (board?.y ?? 0))).toBe(0);
  await queen.click();
  await expect(anna.text('bxa1=Q')).toBeVisible();
});

test('the players can choose how long they build', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  const inviteLink = await anna.createRoom({ setupTime: '2 minutes' });
  await expect(anna.text('you both have 2 minutes to build your setups')).toBeVisible();
  await boris.page.goto(inviteLink);
  await expect(boris.text('both players have 2 minutes to build their setups')).toBeVisible();
  await boris.join(inviteLink);
  for (const player of [anna, boris]) await expect(player.text(/^(2:00|1:5\d)$/)).toBeVisible();
});

test('the default setup is played when the time runs out', async ({ gameServer, newPlayer }) => {
  await gameServer.start({ setupMinuteMs: 6000 });
  const [anna, boris] = [await newPlayer('Anna', CLIPBOARD), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await anna.button('My decks').click();
  await anna.page.getByLabel('Setup code to import').fill('BBNNRRQK');
  await anna.button('Import').click();
  await anna.page.getByLabel('Name for this setup').fill('Cannon');
  await anna.button('Save').click();
  await anna.button('Make default').click();
  await expect(anna.text('you play your default setup “Cannon”')).toBeVisible();
  await expect(boris.text('you play the classical setup')).toBeVisible();

  await anna.button('Resign').click({ timeout: 15_000 });
  await anna.button('Yes, resign').click();
  await anna.button('Copy PGN').click();
  await expect(anna.button('Copied ✓')).toBeVisible();
  const pgn = await anna.page.evaluate(() => navigator.clipboard.readText());
  expect(pgn).toContain('[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/BBNNRRQK');
});

test('two people can play on one device without the server', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  const { page } = players;
  await page.goto('/');
  await players.option('Same device').check();
  await expect(page.getByRole('radio', { name: '4 games' })).toBeChecked();
  await players.button('Start').click();
  for (const name of ['Player 1', 'Player 2']) {
    await expect(page.getByText(`${name}: build your setup`)).toBeVisible();
    await players.submitClassicalSetup();
  }
  await expect(page.getByText('White to move')).toBeVisible();
  await players.button('Agree a draw').click();
  await players.button('Yes, draw').click();
  await players.expectScore('Game 1 of 4', '½ – ½');

  await players.button('Next game').click();
  await expect(players.button('Classical')).toBeDisabled();
  await players.expectEarlierSetups('Earlier setups of Player 2', ['RNBQKBNR']);
  await players.submitSetup('KRRBNBNQ');
  await expect(page.getByText('Player 2: build your setup')).toBeVisible();
  await expect(page.getByRole('img', { name: 'KRRBNBNQ' })).toHaveCount(0);
  await players.button('Leave the series').click();
  await players.button('Player 2 leaves').click();
  await expect(page.getByText('Player 2 has left the series. Player 1 wins it.')).toBeVisible();
  await expect(page.getByLabel('Summary of the series').getByRole('listitem')).toHaveCount(1);
  await players.button('Rematch').click();
  await players.expectScore('Game 1 of 4', '0 – 0');
});
