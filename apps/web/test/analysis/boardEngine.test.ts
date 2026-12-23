import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { Position } from 'rules';
import { BoardEngine, POSITION_LIMITS, type Thoughts } from '../../src/analysis/boardEngine.ts';
import { openText } from '../../src/analysis/boardOpening.ts';
import { Variations } from '../../src/analysis/variations.ts';
import { fakeEngine, settle } from './fakeEngine.ts';

const boardWith = (text: string) => {
  const opening = openText(text);
  if ('problem' in opening) throw new Error(opening.problem);
  const { line } = new Variations(opening.start, opening.moves).view;
  const surroundings = fakeEngine();
  const seen: Thoughts[] = [];
  const thinking = new BoardEngine(surroundings.engine, thoughts => void seen.push(thoughts));
  return { ...surroundings, thinking, line, seen, latest: () => seen.at(-1) };
};

const info = (depth: number, cp: number): string => `info depth ${depth} multipv 1 score cp ${cp} pv a2a3`;

test('the engine looks at the shown position and remembers the others', async () => {
  const { thinking, line, worker, latest } = boardWith('1. e4 e5 *');
  thinking.look(line[1]);
  deepEqual(worker().orders, [{
    type: 'search', startFen: line[0]?.position.toFen(), moves: ['e2e4'], lineCount: 3, limits: POSITION_LIMITS,
  }]);
  await worker().answer(30);
  deepEqual([latest()?.state, latest()?.evaluation?.score], ['done', { cp: -30 }]);
  thinking.look(line[2]);
  equal(latest()?.evaluation, undefined);
  await worker().answer(50);
  thinking.look(line[1]);
  await settle();
  deepEqual([latest()?.state, latest()?.evaluation?.score], ['done', { cp: -30 }]);
  deepEqual(worker().searches(), ['e2e4', 'e2e4 e7e5']);
});

test('after a return a new search does not show less than was known', async () => {
  const { thinking, line, worker, latest } = boardWith('1. e4 *');
  thinking.look(line[0]);
  worker().report({ type: 'output', text: info(12, 40) });
  thinking.look(line[1]);
  thinking.look(line[0]);
  equal(latest()?.evaluation?.depth, 12);
  worker().report({ type: 'done' });
  worker().report({ type: 'output', text: info(5, 90) });
  equal(latest()?.evaluation?.depth, 12);
  worker().report({ type: 'output', text: info(13, 45) });
  equal(latest()?.evaluation?.depth, 13);
});

test('switched off, nothing is calculated; a finished position needs no engine', async () => {
  const { thinking, line, workers, worker, latest } = boardWith('1. f3 e5 2. g4 Qh4# 0-1');
  thinking.look(line.at(-1));
  deepEqual(latest(), { state: 'done', evaluation: { depth: 0, lines: [], score: { mate: 0, winner: 'black' } } });
  equal(workers.length, 0);
  thinking.look(line[0]);
  thinking.look(undefined);
  equal(worker().hasEnded, true);
  deepEqual(latest(), { state: 'off', evaluation: undefined });
});

test('an engine that cannot be loaded is reported, and can be tried again', async () => {
  const { thinking, line, workers, worker, latest } = boardWith(Position.fromSetups('RNBQKBNR', 'RNBQKBNR').toFen());
  thinking.look(line[0]);
  worker().report({ type: 'failed', message: 'no network' });
  await settle();
  equal(latest()?.state, 'failed');
  thinking.retry();
  equal(workers.length, 2);
  await worker().answer(20);
  equal(latest()?.state, 'done');
});
