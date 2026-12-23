import { devices } from '@playwright/test';
import { SITE_URL } from '../support/addresses.ts';
import { expect, test } from '../support/test.ts';

const { defaultBrowserType: _, ...PHONE } = devices['iPhone 13'];

test('an invited player can read how the game is played and then join', async ({ gameServer, newPlayer }) => {
  await gameServer.start();
  const [anna, boris] = [await newPlayer('Anna'), await newPlayer('Boris', PHONE)];
  const invite = await anna.createRoom({ setupTime: '5 minutes' });
  for (const link of ['How to play', 'Read how to play']) {
    await boris.page.goto(invite);
    await boris.link(link).tap();
    await expect(boris.page.getByRole('heading', { name: 'How to play' })).toBeVisible();
    await boris.page.reload();
    await boris.link('Back to the invitation').tap();
    await expect(boris.text('both players have 5 minutes to build their setups')).toBeVisible();
  }
  await boris.join(invite);
  await expect(boris.button('Ready')).toBeVisible();
});

test('the explanation covers building, the reveal, castling with two examples and the king rule', async ({ newPlayer }) => {
  const anna = await newPlayer('Anna', PHONE);
  const { page } = anna;
  await page.goto('/');
  await anna.link('How to play').tap();
  for (const heading of ['1. Build your setup', '2. Both setups are revealed', '3. Castling', '4. A series of games']) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
  await expect(page.getByRole('figure')).toHaveCount(2);
  await expect(anna.text('a player’s king may not start twice on the same file')).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  await anna.link('Set up a game').tap();
  await expect(anna.button('Create a link')).toBeVisible();
});

test('messengers find a title, a description and a picture, and browsers find the icon', async ({ request }) => {
  const page = await (await request.get(`${SITE_URL}?room=abc`)).text();
  const property = (name: string): string => new RegExp(`<meta property="og:${name}" content="([^"]+)"`).exec(page)?.[1] ?? '';
  expect(property('title')).toBe('Deck Chess');
  expect(property('description')).toContain('in secret');
  expect(property('image')).toMatch(/^https:\/\/.+\/preview\.png$/);
  for (const [file, type] of [['preview.png', 'image/png'], ['icon-180.png', 'image/png'], ['icon.svg', 'image/svg+xml']] as const) {
    const answer = await request.get(`${SITE_URL}${file}`);
    expect(answer.headers()['content-type'], file).toContain(type);
  }
  expect(page).toContain('href="./icon.svg"');
});
