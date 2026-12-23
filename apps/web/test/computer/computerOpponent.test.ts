import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { makeUci, Position } from 'rules';
import { ComputerOpponent, type PositionToAnswer } from '../../src/computer/computerOpponent.ts';
import { LEVELS, STRENGTHS } from '../../src/computer/levels.ts';
import { GameRecord } from '../../src/gameRecord.ts';
import { REVEAL_MS } from '../../src/reveal.ts';
import { fakeEngine, settle } from '../analysis/fakeEngine.ts';

const START = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
const FIRST_QUESTION: PositionToAnswer = { startFen: START.toFen(), moves: [], position: START };
const MOVES = ['a2a3', 'a7a6'];
const QUESTION: PositionToAnswer = {
  startFen: START.toFen(),
  moves: MOVES,
  position: GameRecord.replay(START, MOVES).snapshot().position,
};
const SHORT_STEP = 100;

const asking = (randomValue: number, question = QUESTION) => {
  const surroundings = fakeEngine();
  const { engine, network } = surroundings;
  const opponent = new ComputerOpponent(engine, network, () => randomValue);
  const startedAt = network.now();
  let answer: string | undefined;
  let answeredAfter: number | undefined;
  void opponent.answer(question, 8).then(
    choice => {
      answer = choice ? makeUci(choice.move) : 'stopped';
      answeredAfter = network.now() - startedAt;
    },
    () => (answer = 'failed'),
  );
  const pass = async (ms: number): Promise<void> => {
    for (let left = ms; left > 0; left -= SHORT_STEP) await network.pass(SHORT_STEP);
    await settle();
  };
  return { ...surroundings, opponent, pass, result: () => ({ answer, answeredAfter }) };
};

test('an answer that is found at once is held back for 0.6 to 1.2 seconds', async () => {
  for (const [randomValue, pause] of [[0, 600], [0.5, 900], [0.999, 1200]] as const) {
    const { worker, pass, result } = asking(randomValue);
    await worker().answer(20, 'e2e4');
    await pass(pause - SHORT_STEP);
    equal(result().answer, undefined);
    await pass(SHORT_STEP * 2);
    equal(result().answer, 'e2e4');
    equal(Math.abs((result().answeredAfter ?? 0) - pause) <= SHORT_STEP, true);
  }
});

test('the first move of a game waits until both setups have been turned over', async () => {
  const { worker, pass, result } = asking(0, FIRST_QUESTION);
  await worker().answer(20, 'e2e4');
  await pass(REVEAL_MS);
  equal(result().answer, undefined);
  await pass(300);
  equal(result().answer, 'e2e4');
});

test('an engine that does not stop in time is stopped after 1.8 seconds, and its best move so far is played', async () => {
  const { worker, pass, result } = asking(0);
  worker().report({ type: 'output', text: 'info depth 3 multipv 1 score cp 10 pv d2d4' });
  await pass(1700);
  equal(result().answer, undefined);
  await pass(100);
  deepEqual(result(), { answer: 'd2d4', answeredAfter: 1800 });
  equal(worker().orders.at(-1)?.type, 'stop');
});

test('an engine that is still being loaded plays its first idea as soon as it has one', async () => {
  const { worker, pass, result } = asking(0);
  await pass(5000);
  equal(result().answer, undefined);
  worker().report({ type: 'output', text: 'info depth 1 multipv 1 score cp 10 pv g1f3' });
  await settle();
  equal(result().answer, 'g1f3');
});

test('a stopped search gives no answer, and an engine that cannot be loaded fails', async () => {
  const stopped = asking(0);
  stopped.opponent.stop();
  await settle();
  equal(stopped.result().answer, 'stopped');
  const failing = asking(0);
  failing.worker().report({ type: 'failed', message: 'no network' });
  await settle();
  equal(failing.result().answer, 'failed');
});

test('the engine is loaded in advance, but never while an online game is running', async () => {
  const { engine, network, workers, liveGames } = fakeEngine();
  const opponent = new ComputerOpponent(engine, network);
  liveGames.note('room1', network.now() + 60_000);
  opponent.prepare();
  equal(await opponent.answer(QUESTION, 1), undefined);
  equal(workers.length, 0);
  liveGames.remove('room1');
  opponent.prepare();
  equal(workers.length, 1);
});

test('every level has a limit that keeps it within the time', () => {
  for (const level of LEVELS) {
    const { depth = Infinity, moveTimeMs = Infinity } = STRENGTHS[level].limits;
    equal(depth <= 2 || moveTimeMs <= 1500, true);
  }
});
