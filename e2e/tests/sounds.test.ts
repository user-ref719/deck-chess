import { devices } from '@playwright/test';
import { heardOn, listenTo } from '../support/hearing.ts';
import { expect, test } from '../support/test.ts';

test('both players hear the game, but nothing old after a reload and nothing while the sounds are off', async ({
  gameServer,
  newPlayer,
}) => {
  await gameServer.start();
  const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris', phone)];
  for (const { page } of [anna, boris]) await listenTo(page);

  await boris.join(await anna.createRoom());
  await expect.poll(() => heardOn(anna.page)).toEqual(['notify']);
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await anna.move('e2', 'e4');
  await boris.move('d7', 'd5');
  await anna.move('e4', 'd5');
  await expect.poll(() => heardOn(anna.page)).toEqual(['notify', 'notify', 'move', 'move', 'capture']);
  await expect.poll(() => heardOn(boris.page)).toEqual(['notify', 'move', 'move', 'capture']);

  await boris.page.reload();
  await boris.move('d8', 'd5');
  await expect.poll(() => heardOn(boris.page)).toEqual(['capture']);

  await anna.button('Turn sounds off').click();
  await boris.resign();
  await expect(anna.text('You won!')).toBeVisible();
  await expect.poll(() => heardOn(boris.page)).toEqual(['capture', 'loss']);
  expect(await heardOn(anna.page)).toHaveLength(6);

  await anna.page.reload();
  await expect(anna.button('Turn sounds on')).toBeVisible();
});

test('the sound switch is on every screen, and nothing lies under it', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
  const [anna, boris] = [await newPlayer('Anna', phone), await newPlayer('Boris')];
  const switchOf = anna.button('Turn sounds off');
  const expectSwitch = async (): Promise<void> => {
    // A trial click fails if something else would receive it.
    await switchOf.click({ trial: true });
    const box = await switchOf.boundingBox();
    const clock = await anna.page.getByLabel('Clock of Boris').boundingBox({ timeout: 500 }).catch(() => null);
    if (box && clock) expect(clock.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
  };
  await anna.page.goto('/');
  await expectSwitch();
  await anna.button(/My decks/).click();
  await expectSwitch();
  await anna.button('New deck').click();
  await expectSwitch();
  const [bar, board] = [await switchOf.boundingBox(), await anna.page.locator('.half').boundingBox()];
  expect(board?.y ?? 0).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0) - 1);
  const link = await anna.createRoom();
  await expectSwitch();
  await boris.join(link);
  await expect(anna.text('Boris is still building.')).toBeVisible();
  await expectSwitch();
  await anna.submitClassicalSetup();
  await expectSwitch();
  await boris.submitClassicalSetup();
  await expect(anna.text('Your move')).toBeVisible();
  await expectSwitch();
  await anna.resign();
  await expect(anna.text('You lost.')).toBeVisible();
  await expectSwitch();
});

test('on one device the players hear the moves and the result, also without the server', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  await listenTo(players.page);
  await players.page.goto('/');
  await players.button(/Play on this device/).click();
  await players.button('Start').click();
  await players.submitClassicalSetup();
  await players.submitClassicalSetup();
  await players.press('e2', 'e4');
  await players.button('Resign').click();
  await players.button('Yes, resign').click();
  await expect.poll(() => heardOn(players.page)).toEqual(['notify', 'move', 'win']);
});
