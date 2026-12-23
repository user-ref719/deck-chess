import { devices } from '@playwright/test';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];
const CLIPBOARD = { permissions: ['clipboard-read', 'clipboard-write'] };
const CLASSICAL = 'RNBQKBNR';

/** As the site has always stored them. */
const OLDER_DECKS = [
  { id: 'a', name: 'Old friend', code: 'NRKBBQRN' },
  { id: 'b', name: 'Cannon', code: 'BBNNRRQK', isDefault: true },
];

const deck = (player: Player, name: string) =>
  player.page.getByRole('list', { name: 'Saved setups' }).getByRole('listitem').filter({ hasText: name });

const expectDecks = async (player: Player, names: readonly string[]): Promise<void> => {
  const rows = player.page.getByRole('list', { name: 'Saved setups' }).getByRole('listitem');
  await expect(rows).toHaveCount(names.length);
  for (const [index, name] of names.entries()) await expect(rows.nth(index)).toContainText(name);
};

test('decks are built, edited, renamed, deleted, made the default and exchanged as codes', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna', { ...PHONE, ...CLIPBOARD });
  const { page } = anna;
  await page.goto('/');
  await page.evaluate(decks => localStorage.setItem('deck-chess.setups', JSON.stringify(decks)), OLDER_DECKS);
  await page.reload();
  await anna.link('My decks').tap();
  await expectDecks(anna, ['Old friend', 'Cannon']);
  await expect(deck(anna, 'Cannon')).toContainText('default');

  await test.step('build a new one', async () => {
    await anna.button('New deck').tap();
    await expect(anna.button('Save deck')).toBeDisabled();
    await anna.button('Classical').tap();
    // On a piece that is already there, the other piece goes back to the pocket.
    await anna.press('d1', 'e1');
    await page.getByLabel('Name of the deck').fill('Swapped');
    await anna.button('Save deck').tap();
    await expectDecks(anna, ['Old friend', 'Cannon', 'Swapped']);
    await expect(deck(anna, 'Swapped').getByRole('img')).toHaveAccessibleName('RNBKQBNR');
  });

  await test.step('add one by its code', async () => {
    await page.getByLabel('Setup code to import').fill('RNBQKBNN');
    await anna.button('Add by code').tap();
    await expect(page.getByRole('alert').filter({ hasText: 'This is not a setup code.' })).toBeVisible();
    await page.getByLabel('Setup code to import').fill('krrb nbnq');
    await anna.button('Add by code').tap();
    await page.getByLabel('Name of the deck').fill('From Boris');
    await anna.button('Save deck').tap();
    await expect(deck(anna, 'From Boris').getByRole('img')).toHaveAccessibleName('KRRBNBNQ');
  });

  await test.step('edit, rename, default, copy, delete', async () => {
    await deck(anna, 'Cannon').getByRole('button', { name: 'Edit' }).tap();
    await anna.press('g1', 'h1');
    await page.getByLabel('Name of the deck').fill('Big cannon');
    await anna.button('Save deck').tap();
    await expect(deck(anna, 'Big cannon').getByRole('img')).toHaveAccessibleName('BBNNRRKQ');
    await expect(deck(anna, 'Big cannon')).toContainText('default');

    await deck(anna, 'Old friend').getByRole('button', { name: 'Edit' }).tap();
    await anna.button('Classical').tap();
    await anna.button('Cancel').tap();
    await expect(deck(anna, 'Old friend').getByRole('img')).toHaveAccessibleName('NRKBBQRN');

    await deck(anna, 'Old friend').getByRole('button', { name: 'Rename' }).tap();
    await page.getByLabel('New name').fill('Best friend');
    await anna.button('Save name').tap();
    await deck(anna, 'Best friend').getByRole('button', { name: 'Make default' }).tap();
    await expect(deck(anna, 'Best friend')).toContainText('Not default');
    await expect(deck(anna, 'Big cannon')).toContainText('Make default');
    await deck(anna, 'Best friend').getByRole('button', { name: 'Copy code' }).tap();
    await expect(anna.text('Copied NRKBBQRN.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('NRKBBQRN');

    await deck(anna, 'Swapped').getByRole('button', { name: 'Delete' }).tap();
    await anna.button('Keep').tap();
    await deck(anna, 'Swapped').getByRole('button', { name: 'Delete' }).tap();
    await anna.button('Delete for good').tap();
  });

  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  await page.reload();
  await anna.link('My decks').tap();
  await expectDecks(anna, ['Best friend', 'Big cannon', 'From Boris']);
  await expect(deck(anna, 'Best friend')).toContainText('default');
});

for (const [device, options] of Object.entries({ mouse: {}, finger: PHONE })) {
  test(`a selected piece goes back into the pocket with a ${device}`, async ({ newPlayer }) => {
    const anna = await newPlayer('Anna', options);
    await anna.page.goto('/?decks');
    await anna.button('New deck').click();
    await anna.button('Classical').click();
    const takeBack = anna.button('Take the selected piece back');
    await expect(takeBack).toHaveCount(0);
    await anna.pressSquare('d1');
    await takeBack.click();
    await expect(anna.button('queen')).toHaveCount(1);
    await expect(takeBack).toHaveCount(0);
    await anna.placeFromPocket('queen', 'd1');
    await expect(anna.button('queen')).toHaveCount(0);
  });
}

test('both setups of a played game can be saved, but nothing before the reveal', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna', PHONE), await newPlayer('Boris')];
  await boris.join(await anna.createRoom());
  await boris.submitSetup('BBNNRRQK');
  await expect(anna.text('Boris is ready.')).toBeVisible();
  await expect(anna.button(/^Save: /)).toHaveCount(0);
  await anna.submitClassicalSetup();
  await expect(anna.text('Your move')).toBeVisible();
  await anna.resign();

  await anna.button('Save: Boris, game 1').tap();
  await expect(anna.button('Saved: Boris, game 1')).toBeDisabled();
  await anna.button('Rematch').tap();
  await boris.button('Accept the rematch').click();

  // In the next setup phase the same setups are listed again.
  await expect(anna.button('Saved: Boris, game 1')).toBeVisible();
  await anna.button('Show my earlier setups').tap();
  await anna.button('My decks').tap();
  await anna.button('Save: Anna, game 1').tap();
  await expectDecks(anna, ['Boris, game 1', 'Anna, game 1']);
  await expect(deck(anna, 'Boris, game 1')).toContainText('BBNNRRQK');
  await expect(deck(anna, 'Anna, game 1')).toContainText(CLASSICAL);
  await deck(anna, 'Anna, game 1').getByRole('button', { name: 'Delete' }).tap();
  await anna.button('Delete for good').tap();
  await expect(anna.button('Save: Anna, game 1')).toBeEnabled();
  expect(await anna.page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
});

test('on one device the second player does not see what the first one has just saved', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  await players.startOnOneDevice({ seriesLength: 4, setups: ['KQRRBBNN', CLASSICAL] });
  await players.resign();
  await players.button('Next game').click();

  await expect(players.text('Player 1: build your setup')).toBeVisible();
  await players.button('Save: Player 2, game 1').click();
  await expect(players.button('Saved: Player 2, game 1')).toBeVisible();
  await players.submitClassicalSetup();
  await expect(players.text('Player 2: build your setup')).toBeVisible();
  await players.button('Show my earlier setups').click();
  await expect(players.button('Save: Player 2, game 1')).toBeEnabled();

  await players.button('Leave the series').click();
  await players.button('Player 2 leaves').click();
  const summary = players.page.getByLabel('Summary of the series');
  await expect(summary.getByRole('button', { name: 'Saved: Player 2, game 1' })).toBeVisible();
  await summary.getByRole('button', { name: 'Save: Player 1, game 1' }).click();
  await expect(summary.getByRole('button', { name: 'Saved: Player 1, game 1' })).toBeVisible();
});
