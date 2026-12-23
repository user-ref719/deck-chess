import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { LIVE_GAMES_KEY, LiveGames } from '../../src/analysis/liveGames.ts';
import { FakeNetwork } from '../online/fakeNetwork.ts';

const MINUTE = 60_000;

const sharedStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
};

test('two tabs know of each other’s games', () => {
  const [storage, clock] = [sharedStorage(), new FakeNetwork()];
  const [gameTab, otherTab] = [new LiveGames(storage, clock), new LiveGames(storage, clock)];
  const heard: boolean[] = [];
  otherTab.subscribe(() => void heard.push(otherTab.isGameRunning));
  gameTab.note('room1', clock.now() + MINUTE);
  equal(otherTab.isGameRunning, true);
  otherTab.refresh();
  gameTab.note('room1', clock.now() + 2 * MINUTE);
  otherTab.refresh();
  gameTab.remove('room1');
  otherTab.refresh();
  deepEqual(heard, [true, false]);
});

test('with two games the end of one is not enough', () => {
  const clock = new FakeNetwork();
  const games = new LiveGames(sharedStorage(), clock);
  games.note('room1', clock.now() + MINUTE);
  games.note('room2', clock.now() + MINUTE);
  games.remove('room1');
  equal(games.runningRoom, 'room2');
});

test('a game that nobody ends is over when its time is up', async () => {
  const [storage, clock] = [sharedStorage(), new FakeNetwork()];
  new LiveGames(storage, clock).note('room1', clock.now() + MINUTE);
  const afterReload = new LiveGames(storage, clock);
  let changes = 0;
  afterReload.subscribe(() => void (changes += 1));
  equal(afterReload.isGameRunning, true);
  await clock.pass(MINUTE + 500);
  equal(afterReload.isGameRunning, false);
  equal(changes, 1);
});

test('without storage or with damaged contents it still works in its own tab', () => {
  const clock = new FakeNetwork();
  const broken = { getItem: () => { throw new Error('forbidden'); }, setItem: () => { throw new Error('full'); } };
  for (const storage of [undefined, broken]) {
    const games = new LiveGames(storage, clock);
    games.note('room1', clock.now() + MINUTE);
    equal(games.isGameRunning, true);
    games.remove('room1');
    equal(games.isGameRunning, false);
  }
  const damaged = sharedStorage();
  damaged.setItem(LIVE_GAMES_KEY, '{"room1":');
  equal(new LiveGames(damaged, clock).isGameRunning, false);
});
