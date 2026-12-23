import { deepEqual, equal, notEqual } from 'node:assert/strict';
import { test } from 'node:test';
import {
  type AnalysesView,
  analysisProgress,
  GameAnalyses,
  MOVE_LIMITS,
  reviewedPosition,
  START_LIMITS,
} from '../../src/analysis/gameAnalyses.ts';
import { bestSan, judgements } from '../../src/analysis/reviewedGame.ts';
import { fakeEngine, settle } from './fakeEngine.ts';

const FIRST = '1. e4 e5 *';
const SECOND = '1. d4 *';

const analysing = async (...pgns: string[]) => {
  const surroundings = fakeEngine();
  const views: AnalysesView[] = [];
  const analyses = new GameAnalyses(surroundings.engine, surroundings.liveGames, view => void views.push(view));
  analyses.show(pgns);
  await settle();
  return { ...surroundings, analyses, views };
};

const scoresOf = ({ view }: GameAnalyses, pgn: string) =>
  view.reviews.get(pgn)?.evaluations.map(evaluation => evaluation && ('cp' in evaluation.score ? evaluation.score.cp : 'mate'));

test('all starting positions come first, then the moves of the latest game, one position after the other', async () => {
  const { analyses, worker } = await analysing(FIRST, SECOND);
  for (const cp of [10, 20, 30, 40, 50]) await worker().answer(cp);
  deepEqual(worker().searches(), ['', '', 'd2d4', 'e2e4', 'e2e4 e7e5']);
  const limits = worker().orders.map(order => order.type === 'search' && order.limits);
  deepEqual(limits, [START_LIMITS, START_LIMITS, MOVE_LIMITS, MOVE_LIMITS, MOVE_LIMITS]);
  deepEqual(scoresOf(analyses, SECOND), [10, -30]);
  deepEqual(scoresOf(analyses, FIRST), [20, -40, 50]);
  equal(analyses.view.state, 'done');
});

test('the next game does not lose what is already known', async () => {
  const { analyses, worker } = await analysing(FIRST);
  await worker().answer(20);
  analyses.show([FIRST, SECOND]);
  await worker().answer(-40);
  await worker().answer(10);
  deepEqual(worker().searches(), ['', 'e2e4', '', 'd2d4']);
  deepEqual(scoresOf(analyses, FIRST), [20, 40, undefined]);
  analyses.show([]);
  await worker().answer(0);
  equal(analyses.view.state, 'done');
  equal(analyses.view.reviews.size, 0);
});

test('during an online game nothing is calculated or shown, afterwards the work goes on', async () => {
  const { analyses, views, liveGames, network, workers, worker } = await analysing(FIRST);
  await worker().answer(20);
  liveGames.note('room1', network.now() + 60_000);
  await settle();
  equal(worker().hasEnded, true);
  deepEqual([views.at(-1)?.state, views.at(-1)?.reviews.size], ['paused', 0]);
  await settle();
  equal(workers.length, 1);
  liveGames.remove('room1');
  await settle();
  equal(workers.length, 2);
  deepEqual(worker().searches(), ['e2e4']);
  deepEqual(scoresOf(analyses, FIRST), [20, undefined, undefined]);
});

test('an engine that cannot be loaded is reported, and a new attempt is possible', async () => {
  const { analyses, workers, worker } = await analysing(FIRST);
  worker().report({ type: 'failed', message: 'no network' });
  await settle();
  equal(analyses.view.state, 'failed');
  equal(workers.length, 1);
  analyses.retry();
  equal(analyses.view.state, 'working');
  await worker().answer(20);
  deepEqual(scoresOf(analyses, FIRST), [20, undefined, undefined]);
});

test('after closing, the engine is gone', async () => {
  const { analyses, workers, worker } = await analysing(FIRST);
  analyses.close();
  await settle();
  equal(worker().hasEnded, true);
  equal(workers.length, 1);
});

test('checkmate is known without the engine; mistakes, blunders and the best move are named', async () => {
  const pgn = '1. f3 e5 2. g4 Qh4# 0-1';
  const { analyses, worker } = await analysing(pgn);
  // The engine speaks for the player to move: White is slightly worse after 1. f3 and nearly lost after 2. g4.
  await worker().answer(20, 'e2e4');
  await worker().answer(40, 'e7e5');
  await worker().answer(-45, 'e2e4');
  await worker().answer(900, 'd8h4');
  equal(analyses.view.state, 'done');
  deepEqual(scoresOf(analyses, pgn), [20, -40, -45, -900, 'mate']);
  const review = analyses.view.reviews.get(pgn);
  if (!review) throw new Error('The game is missing');
  deepEqual(judgements(review.game, review.evaluations), [undefined, undefined, undefined, 'blunder', undefined]);
  equal(bestSan(review.game.positions[2], review.evaluations[2]), 'e4');
});

test('the progress counts the game on the board first, then all of them', async () => {
  const { analyses, worker } = await analysing(FIRST, SECOND);
  for (const cp of [10, 20, 30]) await worker().answer(cp);
  deepEqual(analysisProgress(analyses.view, FIRST), { isThisGame: true, done: 1, total: 3 });
  deepEqual(analysisProgress(analyses.view, SECOND), { isThisGame: false, done: 3, total: 5 });
  for (const cp of [40, 50]) await worker().answer(cp);
  equal(analysisProgress(analyses.view, SECOND), undefined);
});

test('a position is shown as unknown until the engine has seen it, and not at all during an online game', async () => {
  const { analyses, worker, liveGames, network } = await analysing(FIRST);
  await worker().answer(20);
  equal(reviewedPosition(analyses.view, FIRST, 1).evaluation, 'unknown');
  notEqual(reviewedPosition(analyses.view, FIRST, 0).evaluation, 'unknown');
  equal(reviewedPosition(analyses.view, undefined, 0).evaluation, undefined);
  liveGames.note('room1', network.now() + 60_000);
  equal(reviewedPosition(analyses.view, FIRST, 0).evaluation, undefined);
});
