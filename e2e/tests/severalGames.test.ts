import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const CLIPBOARD = { permissions: ['clipboard-read', 'clipboard-write'] };
const CLASSICAL = 'RNBQKBNR';

const copied = (player: Player): Promise<string> => player.page.evaluate(() => navigator.clipboard.readText());

const nextGame = async (players: readonly Player[]): Promise<void> => {
  for (const player of players) await player.button('Next game').click();
};

test('a whole series of 4 games, with a forbidden king file and a lost connection', async ({ gameServer, newPlayer }) => {
  test.slow();
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna', CLIPBOARD), await newPlayer('Boris')];
  const players = [anna, boris];
  await boris.join(await anna.createRoom({ seriesLength: 4 }));

  await test.step('game 1: Boris wins with Black', async () => {
    await anna.expectScore('Game 1 of 4', '0 – 0');
    for (const player of players) await player.submitClassicalSetup();
    await anna.move('e2', 'e4');
    await anna.resign();
    for (const player of players) await player.expectScore('Game 1 of 4', '0 – 1');
    await anna.button('Next game').click();
    await expect(boris.text('Anna is ready for it.')).toBeVisible();
    await boris.button('Next game').click();
  });

  await test.step('game 2: the e-file is closed to both kings', async () => {
    await expect(anna.page.locator('.cg-wrap.orientation-black')).toBeVisible();
    await expect(boris.page.locator('.cg-wrap.orientation-white')).toBeVisible();
    await anna.expectEarlierSetups('Earlier setups of Boris', [CLASSICAL]);
    await expect(anna.text('Place your king. You can’t use e again.')).toBeVisible();
    await expect(anna.text('Boris can’t put the king on e again.')).toBeVisible();
    await expect(anna.button('Classical')).toBeDisabled();

    // Everything but the king is still there. On its old file it cannot be placed.
    await anna.placeFromPocket('king', 'e8');
    await expect(anna.button('king')).toBeVisible();
    await expect(anna.button('Ready')).toBeDisabled();
    await anna.button('My decks').click();
    await anna.importSetup(CLASSICAL);
    await expect(anna.page.getByRole('alert').filter({ hasText: 'the king stands on a file' })).toBeVisible();
    anna.sendToServer({ type: 'setup:submit', setup: CLASSICAL });
    await anna.placeFromPocket('king', 'd8');
    await anna.placeFromPocket('queen', 'e8');
    await expect(boris.text('Anna is still building.')).toBeVisible();
    await anna.button('Ready').click();
    await expect(boris.text('Anna is ready.')).toBeVisible();
    await boris.expectEarlierSetups('Earlier setups of Anna', [CLASSICAL]);
  });

  await test.step('game 2: Boris loses the connection, comes back and still sees everything', async () => {
    boris.goOffline();
    await expect(anna.text('Boris has lost the connection.')).toBeVisible();
    boris.goOnline();
    await boris.page.reload();
    await boris.expectScore('Game 2 of 4', '0 – 1');
    await boris.expectEarlierSetups('Earlier setups of Anna', [CLASSICAL]);
    await expect(boris.button('Classical')).toBeDisabled();
    await boris.submitSetup('NRKBBQRN');
    await boris.move('e2', 'e4');
    await boris.resign();
    for (const player of players) await player.expectScore('Game 2 of 4', '1 – 1');
    await nextGame(players);
  });

  await test.step('game 3: a draw', async () => {
    await anna.expectEarlierSetups('Earlier setups of Boris', ['NRKBBQRN', CLASSICAL]);
    await anna.button('Show my earlier setups').click();
    await anna.expectEarlierSetups('My earlier setups', ['RNBKQBNR', CLASSICAL]);
    await anna.submitSetup('KRRBNBNQ');
    await boris.submitSetup('BBNNRRQK');
    await anna.move('e2', 'e4');
    await anna.button('Offer draw').click();
    await boris.button('Accept draw').click();
    for (const player of players) await player.expectScore('Game 3 of 4', '1½ – 1½');
    await nextGame(players);
  });

  await test.step('game 4: Anna wins the game and the series', async () => {
    await anna.submitSetup('QKRRNNBB');
    await boris.submitSetup('QRNBBNKR');
    await boris.move('e2', 'e4');
    await boris.resign();
    for (const player of players) {
      await player.expectScore('Game 4 of 4', '2½ – 1½');
      await expect(player.text('Anna wins the series 2½ – 1½.')).toBeVisible();
      await expect(player.page.getByLabel('Summary of the series').getByRole('listitem')).toHaveCount(4);
      await expect(player.button('Next game')).toBeHidden();
    }
    await anna.button('Copy all PGNs').click();
    await expect(anna.button('Copied ✓')).toBeVisible();
    expect((await copied(anna)).match(/\[Round "\d"\]\n\[White "\w+"\]/g)).toEqual([
      '[Round "1"]\n[White "Anna"]',
      '[Round "2"]\n[White "Boris"]',
      '[Round "3"]\n[White "Anna"]',
      '[Round "4"]\n[White "Boris"]',
    ]);
    const all = await anna.download('Download all games as one PGN file');
    expect(all.name).toMatch(/^deck-chess-\d{4}-\d\d-\d\d-4-games\.pgn$/);
    expect(all.text).toBe(await copied(anna));
    expect(await anna.download('Download all')).toEqual(all);
    const last = await anna.download('Download PGN');
    expect(last.name).toMatch(/-game-4\.pgn$/);
    expect(all.text.endsWith(last.text)).toBe(true);
    expect(last.text.match(/\[Round "\d"\]/g)).toEqual(['[Round "4"]']);
  });

  await test.step('the rematch is a new series', async () => {
    await anna.button('Rematch').click();
    await boris.button('Accept the rematch').click();
    for (const player of players) {
      await player.expectScore('Game 1 of 4', '0 – 0');
      await expect(player.button('Classical')).toBeEnabled();
      await expect(player.page.getByRole('list', { name: /earlier setups/i })).toHaveCount(0);
    }
  });
});

test('free play with two rematches, both with the same setups', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna', CLIPBOARD), await newPlayer('Boris')];
  const players = [anna, boris];
  await boris.join(await anna.createRoom());
  await anna.submitSetup('NRKBBQRN');
  await boris.submitClassicalSetup();

  for (const [index, score] of ['0 – 1', '0 – 2', '0 – 3'].entries()) {
    const white = index % 2 === 0 ? anna : boris;
    await white.move('e2', 'e4');
    await anna.resign();
    for (const player of players) await player.expectScore(`Game ${index + 1}`, score);
    if (index === 2) break;
    await anna.button('Rematch').click();
    await boris.button('Accept the rematch').click();
    await boris.expectEarlierSetups('Earlier setups of Anna', Array(index + 1).fill('NRKBBQRN'));
    // The previous setup is complete, so it only has to be confirmed.
    for (const player of players) await player.button('Ready').click();
  }
  await anna.button('Copy all PGNs').click();
  await expect(anna.button('Copied ✓')).toBeVisible();
  const fens = (await copied(anna)).match(/(?<=\[FEN ")\S+/g);
  const [asWhite, asBlack] = ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/NRKBBQRN', 'nrkbbqrn/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'];
  expect(fens).toEqual([asWhite, asBlack, asWhite]);
});

test('a player can leave the series after a confirmation', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await boris.join(await anna.createRoom({ seriesLength: 6 }));
  await anna.submitClassicalSetup();
  await anna.button('Leave the series').click();
  await anna.button('Stay').click();
  await expect(boris.text('Anna is ready.')).toBeVisible();
  await anna.button('Leave the series').click();
  await anna.button('Yes, leave').click();
  for (const player of [anna, boris]) {
    await expect(player.text('Anna has left the series. Boris wins it.')).toBeVisible();
  }
});
