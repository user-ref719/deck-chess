import { devices, type Page } from '@playwright/test';
import { GAME_SERVER_PORT } from '../support/addresses.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

const LENGTHS = ['Free play', '4 games', '6 games', '8 games'];
const TIMES = ['3 + 2', '5 + 3', '10 + 0', '10 + 5', '15 + 10', '30 + 20'];

const LEVELS = ['Beginner', 'Easy', 'Casual', 'Medium', 'Advanced', 'Hard', 'Very hard', 'Expert'].map(
  (name, index) => `Level ${index + 1}, ${name}`,
);
const BUILD_TIMES = ['1 minute', '2 minutes', '5 minutes'];

const expectOptions = async (page: Page, group: string, names: readonly string[]): Promise<void> => {
  const options = page.getByRole('group', { name: group }).getByRole('radio');
  await expect(options).toHaveCount(names.length);
  for (const [index, name] of names.entries()) await expect(options.nth(index)).toHaveAccessibleName(name);
};

const fits = (page: Page): Promise<boolean> => page.evaluate(() => document.body.scrollWidth <= window.innerWidth);

for (const [size, options] of Object.entries({ computer: { viewport: { width: 1280, height: 800 } }, phone: PHONE })) {
  test(`the home screen offers every game with all its options on a ${size}`, async ({ newPlayer }) => {
    const anna = await newPlayer('Anna', options);
    const { page } = anna;
    await page.goto('/');
    await expectOptions(page, 'Opponent', ['Friend', 'Computer', 'Same device']);

    await expect(anna.option('Friend')).toBeChecked();
    await expect(anna.button('Create a link')).toBeDisabled();
    await page.getByLabel('Your name').fill('Anna');
    await expect(anna.button('Create a link')).toBeEnabled();
    await expectOptions(page, 'Games in the series', LENGTHS);
    await expectOptions(page, 'Minutes + seconds per move', TIMES);
    await expectOptions(page, 'Time to build a setup', BUILD_TIMES);
    await expect(anna.option('1 minute')).toBeChecked();
    await expect(anna.text('a player’s king may not start twice on the same file')).toBeVisible();
    await anna.option('Free play').check();
    await expect(anna.text('As many rematches as you like')).toBeVisible();
    expect(await fits(page)).toBe(true);

    await anna.option('Computer').check();
    await expectOptions(page, 'Games in the series', LENGTHS);
    await expectOptions(page, 'Level', LEVELS);
    await expect(anna.text('There are no clocks.')).toBeVisible();
    await expect(page.getByLabel('Your name')).toHaveCount(0);
    await expect(anna.button('Play')).toBeEnabled();

    await anna.option('Same device').check();
    await expectOptions(page, 'Games in the series', LENGTHS);
    await expect(anna.button('Start')).toBeEnabled();
    expect(await fits(page)).toBe(true);

    for (const name of ['How to play', 'My decks', 'Analysis board', 'Source and credits']) await expect(anna.link(name)).toBeVisible();
    await expect(anna.button('Turn sounds off')).toBeVisible();
  });
}

test('the last choices are remembered', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await page.goto('/');
  await anna.option('10 + 5').check();
  await anna.option('5 minutes').check();
  await anna.option('8 games').check();
  await anna.option('Computer').check();
  await page.getByRole('radio', { name: 'Level 4,' }).check();
  await page.reload();
  await expect(anna.option('Computer')).toBeChecked();
  await expect(anna.option('8 games')).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Level 4,' })).toBeChecked();
  await anna.option('Friend').check();
  await expect(anna.option('10 + 5')).toBeChecked();
  await expect(anna.option('5 minutes')).toBeChecked();
});

const matchOf = (player: Player): Promise<string | null> =>
  player.page.evaluate(() => localStorage.getItem('deck-chess.computerMatch'));

test('a new game does not silently replace a match against the computer', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await anna.startAgainstComputer({ level: 1, seriesLength: 4 });
  await anna.submitClassicalSetup();
  await expect(anna.button('Resign')).toBeVisible();
  const saved = await matchOf(anna);
  expect(saved).not.toBeNull();

  await anna.startOnOneDevice({ seriesLength: 4 });
  await page.goto('/');
  await expect(anna.text('Your match against the computer: level 1, game 1 of 4')).toBeVisible();
  await anna.option('Computer').check();
  await anna.button('Play').click();
  await expect(anna.text('Your match against the computer is not over.')).toBeVisible();
  expect(await matchOf(anna)).not.toBeNull();
  await anna.button('Go on with it').click();
  await expect(anna.button('Resign')).toBeVisible();

  await anna.link('Start page').click();
  await anna.button('Play').click();
  await anna.button('Start a new one').click();
  await expect(anna.button('Ready')).toBeVisible();
  await anna.expectScore('Game 1 of 4', '0 – 0');
});

test('the home screen leads back into the room, and into a running game', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris')];
  const invite = await anna.createRoom();
  await anna.link('Start page').click();
  await expect(anna.text('You were in a room a short while ago.')).toBeVisible();
  await anna.link('Back to the room').click();
  await expect(anna.page.locator('.link')).toHaveText(invite);

  await boris.join(invite);
  await anna.submitClassicalSetup();
  await boris.submitClassicalSetup();
  await expect(anna.text('Your move')).toBeVisible();
  await anna.link('Start page').click();
  await expect(anna.text('You are playing an online game in this browser.')).toBeVisible();
  await anna.link('Back to the game').click();
  await expect(anna.text('Your move')).toBeVisible();
});

test('without a game server only the games that need none can be chosen', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  // The same site, built without the address of a server.
  await anna.page.route('**/assets/index-*.js', async route => {
    const response = await route.fetch();
    const code = await response.text();
    await route.fulfill({ response, body: code.replaceAll(`http://localhost:${GAME_SERVER_PORT}`, '') });
  });
  await anna.page.goto('/');
  await expect(anna.option('Friend')).toBeDisabled();
  await expect(anna.text('Online play is not set up on this site yet.')).toBeVisible();
  await expect(anna.option('Computer')).toBeChecked();
  await expect(anna.button('Play')).toBeEnabled();
});

test('a match from the time of the five levels goes on with the same strength', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  const { page } = anna;
  await anna.startAgainstComputer({ level: 1, seriesLength: 4 });
  await anna.submitClassicalSetup();
  await expect(anna.button('Resign')).toBeVisible();
  // As the site wrote it then: without the number of levels.
  await page.evaluate(() => {
    const { levelCount: _, ...match } = JSON.parse(localStorage.getItem('deck-chess.computerMatch') ?? '{}');
    localStorage.setItem('deck-chess.computerMatch', JSON.stringify({ ...match, level: 5 }));
  });
  await page.goto('/');
  await expect(anna.text('Your match against the computer: level 8, game 1 of 4')).toBeVisible();
  await anna.button('Go on').click();
  await expect(anna.button('Resign')).toBeVisible();
  await expect(page.getByLabel('Score')).toContainText('Computer (level 8)');
});

test('all licences and sources are on a page of their own', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna');
  await anna.page.goto('/');
  await anna.link('Source and credits').click();
  const page = anna.page.getByRole('main');
  const NAMES = [
    'Chessground', 'cburnett', 'Colin M.L. Burnett', 'chessops', 'Fairy-Stockfish', 'JJTaynos', 'Kenney', 'PyChess', 'Figtree',
    'GNU General Public License, version 3', 'SIL Open Font License',
  ];
  for (const name of NAMES) await expect(page).toContainText(name);
  const links = await page.getByRole('link').evaluateAll(all => all.map(link => (link as HTMLAnchorElement).href));
  for (const part of ['/LICENSE', '/packages/engine', '/sounds/CREDITS.md', '/fonts/OFL.txt']) {
    expect(links.some(link => link.endsWith(part)), part).toBe(true);
  }
  await expect(anna.link('Start page')).toBeVisible();
});
