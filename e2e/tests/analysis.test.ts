import { devices, type Page } from '@playwright/test';
import { EngineWatch, expectNoEngine, scoresOn } from '../support/engine.ts';
import type { Player } from '../support/player.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

const analysisOn = (page: Page) => page.getByRole('region', { name: 'Analysis' });
const barOn = (page: Page) => page.getByRole('img', { name: /^Evaluation:/ });
const movesOf = (page: Page) => page.getByRole('list', { name: 'Moves' });

/** Black loses the queen for nothing and is mated soon after. */
const BLUNDER = [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['d8', 'g5'], ['f3', 'g5'], ['g8', 'f6']] as const;

const waitForAnalysis = async ({ page }: Player): Promise<void> => {
  await expect(analysisOn(page).getByText('Starting position:')).toBeVisible();
  await expect(analysisOn(page).getByRole('progressbar')).toHaveCount(0, { timeout: 45_000 });
};

test('a finished game is analysed by itself, on a phone too', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris', PHONE);
  const { page } = players;
  const engine = new EngineWatch(page);
  await players.startOnOneDevice();
  await players.moveInTurns(BLUNDER);
  expect(engine.activity).toEqual({ downloads: 0, starts: 0 });
  await expect(scoresOn(page)).toHaveCount(0);
  await players.resign();
  await expect(analysisOn(page).getByRole('progressbar')).toBeVisible();
  // The next game does not have to wait for the analysis.
  await expect(players.button('Rematch')).toBeEnabled();
  await waitForAnalysis(players);
  await expect(analysisOn(page)).toContainText(/Starting position: (about equal|[+-]\d\.\d)/);

  await test.step('the blunder is marked, and the better move is named', async () => {
    await expect(movesOf(page)).toContainText('Qg5??');
    await movesOf(page).getByRole('button', { name: 'Qg5' }).tap();
    await expect(analysisOn(page)).toContainText(/2… Qg5\?\?\s*\+\d+\.\d\s*Better was \S+/);
    // The best answer is an arrow on the board.
    await expect(page.locator('.cg-shapes line')).toHaveCount(1);
  });

  await test.step('bar and board follow a press on the graph', async () => {
    const graph = page.getByRole('button', { name: /Evaluation graph/ });
    const { width = 0 } = (await graph.boundingBox()) ?? {};
    await graph.tap({ position: { x: 2, y: 20 } });
    await expect(movesOf(page).locator('[aria-current]')).toHaveCount(0);
    const atStart = await barOn(page).getAttribute('aria-label');
    await graph.tap({ position: { x: (width * 5) / 6, y: 20 } });
    await expect(movesOf(page).locator('[aria-current]')).toHaveText('Nxg5');
    await expect(barOn(page)).toHaveAttribute('aria-label', /^Evaluation: \+\d+\.\d$/);
    expect(await barOn(page).getAttribute('aria-label')).not.toBe(atStart);
    expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test('the next game can start at once; earlier games are finished meanwhile, and the summary shows every start', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  const { page } = players;
  await players.startOnOneDevice({ seriesLength: 4 });
  await players.moveInTurns(BLUNDER.slice(0, 2));
  await players.resign();
  await players.button('Next game').click();
  for (const code of ['RKBQNBNR', 'BBRKQRNN']) {
    await expect(players.text(/build your setup/)).toBeVisible();
    await players.submitSetup(code);
  }
  await expect(scoresOn(page)).toHaveCount(0);
  await players.moveInTurns([['e2', 'e4']]);
  await players.resign();
  await waitForAnalysis(players);
  await players.button('Leave the series').click();
  await players.button('Player 1 leaves').click();
  const summary = page.getByRole('region', { name: 'Summary of the series' });
  await expect(summary.getByText(/Starting position: (about equal|[+-]\d+\.\d)/)).toHaveCount(2);
});

test('without the engine everything else works, and the player can try again', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  const { page } = players;
  await page.context().route(/stockfish.*wasm/, route => route.abort());
  await players.startOnOneDevice();
  await players.moveInTurns(BLUNDER.slice(0, 2));
  await players.resign();
  await expect(players.text('The chess engine could not be loaded')).toBeVisible();
  await players.button('One move back').click();
  await expect(movesOf(page).locator('[aria-current]')).toHaveText('e4');
  await page.context().unroute(/stockfish.*wasm/);
  await players.button('Try again').click();
  await waitForAnalysis(players);
  await expect(barOn(page)).toBeVisible();
});

test('an engine that fails before it gets its first order causes no error on the page', async ({ newPlayer }) => {
  const players = await newPlayer('Anna and Boris');
  const { page } = players;
  await page.context().route(/stockfish.*wasm/, route => route.abort());
  await players.startOnOneDevice();
  await players.moveInTurns(BLUNDER.slice(0, 2));
  const worker = page.waitForEvent('worker');
  await players.resign();
  const failure = page.waitForEvent('requestfailed', request => request.url().includes('stockfish'));
  await page.evaluate(url => void new Worker(url, { type: 'module' }), (await worker).url());
  await failure;
  await page.waitForTimeout(500);
  await expect(players.text('The chess engine could not be loaded')).toBeVisible();
});

test('fair play: during an online game no engine runs and no score is shown, in no tab', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris', PHONE)];
  const watches = [new EngineWatch(anna.page), new EngineWatch(boris.page)];

  await boris.join(await anna.createRoom());
  // Another tab of Anna's browser with a finished game and its analysis.
  const other = await anna.openTab();
  await other.startOnOneDevice();
  await other.moveInTurns(BLUNDER);
  await other.resign();
  await waitForAnalysis(other);
  await expect(barOn(other.page)).toBeVisible();

  await test.step('the first game: neither player’s page has anything to do with the engine', async () => {
    const before = watches.map(({ activity }) => activity);
    await anna.submitClassicalSetup();
    await boris.submitClassicalSetup();
    await anna.move('e2', 'e4');
    await boris.move('e7', 'e5');
    await expect(other.text('The analysis goes on when your online game is over.')).toBeVisible();
    for (const { page } of [anna, boris, other]) await expectNoEngine(page);
    await anna.page.keyboard.press('ArrowLeft');
    await expectNoEngine(anna.page);
    expect(watches.map(({ activity }) => activity)).toEqual(before);
  });

  await test.step('a reload in the middle changes nothing', async () => {
    await anna.page.reload();
    await expect(anna.text('Your move')).toBeVisible();
    await expectNoEngine(anna.page);
    await expectNoEngine(other.page);
  });

  await test.step('after the result all pages show their analyses', async () => {
    await boris.resign();
    for (const player of [anna, boris, other]) {
      await waitForAnalysis(player);
      await expect(barOn(player.page)).toBeVisible();
    }
  });

  await test.step('the rematch: analyses that are already there disappear as well', async () => {
    await anna.button('Rematch').click();
    await boris.button('Accept the rematch').click();
    await anna.submitClassicalSetup();
    await boris.submitClassicalSetup();
    await boris.move('d2', 'd4');
    const before = watches.map(({ activity }) => activity);
    await anna.move('d7', 'd5');
    await expect(movesOf(boris.page)).toContainText('d5');
    for (const { page } of [anna, boris, other]) await expectNoEngine(page);
    expect(watches.map(({ activity }) => activity)).toEqual(before);
  });
});
