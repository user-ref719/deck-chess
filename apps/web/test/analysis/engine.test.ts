import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import type { SearchRequest } from '../../src/analysis/engine.ts';
import { fakeEngine, settle } from './fakeEngine.ts';

const request = (...moves: string[]): SearchRequest => ({
  startFen: 'the start', moves, turn: moves.length % 2 === 0 ? 'white' : 'black', lineCount: 1, limits: { nodes: 5 },
});

test('the engine is loaded with the first search and reports its progress', async () => {
  const { engine, workers, worker } = fakeEngine();
  equal(workers.length, 0);
  const depths: number[] = [];
  const result = engine.search(request(), ({ depth }) => void depths.push(depth));
  deepEqual(worker().orders, [{ type: 'search', startFen: 'the start', moves: [], lineCount: 1, limits: { nodes: 5 } }]);
  worker().report({ type: 'output', text: 'info depth 3 multipv 1 score cp 10 pv e2e4' });
  await worker().answer(20, 'd2d4');
  deepEqual(depths, [3, 9]);
  deepEqual((await result)?.score, { cp: 20 });
});

test('a new search ends the one before, and only starts when the engine is free', async () => {
  const { engine, worker } = fakeEngine();
  const first = engine.search(request());
  const second = engine.search(request('e2e4'));
  const third = engine.search(request('d2d4'));
  equal(await first, undefined);
  equal(await second, undefined);
  deepEqual(worker().orders.map(({ type }) => type), ['search', 'stop']);
  // What the first search still says does not count for the others.
  await worker().answer(500);
  deepEqual(worker().searches(), ['', 'd2d4']);
  await worker().answer(30);
  deepEqual((await third)?.score, { cp: -30 });
});

test('an engine that cannot be loaded makes the search fail; the next one tries again', async () => {
  const { engine, workers, worker } = fakeEngine();
  const outcome = engine.search(request()).then(() => 'fine', () => 'failed');
  worker().report({ type: 'failed', message: 'no network' });
  equal(await outcome, 'failed');
  equal(worker().hasEnded, true);
  void engine.search(request());
  equal(workers.length, 2);
});

test('when an online game starts, the engine is gone at once and does not start before the end', async () => {
  const { engine, liveGames, network, workers, worker } = fakeEngine();
  const running = engine.search(request());
  liveGames.note('room1', network.now() + 60_000);
  equal(await running, undefined);
  equal(worker().hasEnded, true);
  equal(await engine.search(request()), undefined);
  equal(workers.length, 1);
  liveGames.remove('room1');
  void engine.search(request());
  await settle();
  equal(workers.length, 2);
});
