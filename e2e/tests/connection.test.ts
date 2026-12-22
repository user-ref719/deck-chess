import type { Settings } from '../../apps/server/src/settings.ts';
import type { GameServer } from '../support/gameServer.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const startGame = async (
  gameServer: GameServer,
  [anna, boris]: [Player, Player],
  settings: Partial<Settings> = {},
): Promise<void> => {
  await gameServer.start(settings);
  await boris.join(await anna.createRoom());
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await anna.move('e2', 'e4');
  await expect(boris.text('Your move')).toBeVisible();
};

test('a player who loses the connection comes back without help and plays on', async ({ gameServer, newPlayer }) => {
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await startGame(gameServer, [anna, boris]);
  boris.goOffline();
  await expect(boris.text('Connection lost. Reconnecting…')).toBeVisible();
  await expect(anna.text(/You can claim the win in (1:00|0:5\d)/)).toBeVisible();
  await expect(anna.button('Claim the win')).toBeDisabled();

  boris.goOnline();
  await expect(boris.text('Connection lost. Reconnecting…')).toBeHidden({ timeout: 15_000 });
  await expect(anna.text(/claim the win/)).toBeHidden();
  await boris.move('e7', 'e5');
  await anna.move('g1', 'f3');
  await expect(boris.text('Nf3')).toBeVisible();
});

test('the win can be claimed against a player who stays away', async ({ gameServer, newPlayer }) => {
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await startGame(gameServer, [anna, boris], { winClaimMs: 2000 });
  await boris.page.close();
  await anna.button('Claim the win').click();
  await expect(anna.text('The opponent left · White wins. You won!')).toBeVisible();
});

test('a reload brings the player back into the game', async ({ gameServer, newPlayer }) => {
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await startGame(gameServer, [anna, boris]);
  await boris.page.reload();
  await boris.move('c7', 'c5');
  await expect(anna.text('c5')).toBeVisible();
  await expect(boris.page.getByRole('list', { name: 'Moves' })).toHaveText(/1\s*e4\s*c5/);
});

test("the creator who opens the own invite link gets the own seat, not the opponent's", async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  const inviteLink = await anna.createRoom();
  const secondTab = await anna.page.context().newPage();
  await secondTab.goto(inviteLink);
  await expect(secondTab.getByText('Waiting for your friend…')).toBeVisible();
  await expect(secondTab.locator('.link')).toHaveText(inviteLink);
  await expect(anna.text('This room is open in another tab or window of this browser.')).toBeVisible();
  await secondTab.close();

  await anna.button('Play here').click();
  await boris.join(inviteLink);
  await expect(anna.text('Boris is still building.')).toBeVisible();
  await expect(boris.text('Anna is still building.')).toBeVisible();

  const eve = await newPlayer('Eve');
  await eve.join(inviteLink);
  await expect(eve.text('This room already has two players.')).toBeVisible();
});

test('a sleeping server is announced, and the room is created as soon as it is awake', async ({ gameServer, newPlayer }) => {
  const anna = await newPlayer('Anna');
  const link = anna.createRoom();
  await expect(anna.text('The server is waking up.')).toBeVisible();
  await gameServer.start();
  expect(await link).toContain('?room=');
});

test('after a restart of the server the players learn that their room is lost', async ({ gameServer, newPlayer }) => {
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  await startGame(gameServer, [anna, boris]);
  boris.goOffline();
  await gameServer.stop();
  await expect(anna.text('This room was closed, because the server restarted')).toBeVisible();
  await gameServer.start();
  boris.goOnline();
  await expect(boris.text('This room no longer exists.')).toBeVisible({ timeout: 15_000 });
  await boris.page.reload();
  await expect(boris.page.getByLabel('Your name')).toHaveValue('Boris');
});
