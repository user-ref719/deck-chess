import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { AnalysisPause } from '../../src/computer/analysisPause.ts';
import { GameAnalyses } from '../../src/analysis/gameAnalyses.ts';
import { Engine } from '../../src/analysis/engine.ts';
import { fakeEngine, FakeWorker, settle } from '../analysis/fakeEngine.ts';

test('both an online game and a game against the computer are reported', () => {
  const { liveGames, network } = fakeEngine();
  const pause = new AnalysisPause(liveGames);
  const reports: boolean[] = [];
  const end = pause.subscribe(() => void reports.push(pause.isGameRunning));
  pause.isPlaying = true;
  pause.isPlaying = true;
  pause.isPlaying = false;
  liveGames.note('room1', network.now() + 60_000);
  liveGames.remove('room1');
  end();
  pause.isPlaying = true;
  deepEqual(reports, [true, false, true, false]);
});

test('during a game against the computer earlier games are neither analysed nor shown', async () => {
  const pause = new AnalysisPause(fakeEngine().liveGames);
  const workers: FakeWorker[] = [];
  const engine = new Engine(report => {
    const worker = new FakeWorker(report);
    workers.push(worker);
    return worker;
  }, pause);
  const analyses = new GameAnalyses(engine, pause, () => {});
  analyses.show(['1. e4 *']);
  await workers[0]?.answer(20);
  equal(analyses.view.reviews.size, 1);
  pause.isPlaying = true;
  await settle();
  equal(workers[0]?.hasEnded, true);
  deepEqual([analyses.view.state, analyses.view.reviews.size], ['paused', 0]);
  pause.isPlaying = false;
  await settle();
  equal(workers.length, 2);
  equal(analyses.view.reviews.size, 1);
});
