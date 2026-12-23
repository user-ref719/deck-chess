import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { makeUci, Position } from 'rules';
import type { Evaluation } from '../../src/analysis/evaluation.ts';
import type { Score } from '../../src/analysis/score.ts';
import type { Strength } from '../../src/computer/levels.ts';
import { chooseMove } from '../../src/computer/moveChoice.ts';
import { seeded } from './support/random.ts';

const WHITE = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
const BLACK = WHITE.play({ from: 12, to: 28 });
const PERFECT: Strength = { lineCount: 3, limits: {}, inaccuracy: 0, carelessness: 0 };

const evaluationOf = (...lines: readonly (readonly [string, Score])[]): Evaluation => ({
  depth: 9,
  lines: lines.map(([move, score]) => ({ moves: [move], score })),
  score: lines[0]?.[1] ?? { cp: 0 },
});

const played = (position: Position, evaluation: Evaluation, strength = PERFECT, random = seeded(1)): string =>
  makeUci(chooseMove(position, evaluation, strength, random).move);

test('without errors the best move for the own colour is played', () => {
  const evaluation = evaluationOf(['e7e5', { cp: 30 }], ['c7c5', { cp: -20 }], ['e7e6', { cp: 40 }]);
  equal(played(BLACK, evaluation), 'c7c5');
  deepEqual(chooseMove(BLACK, evaluation, PERFECT, seeded(1)).isBetter, true);
  equal(chooseMove(WHITE, evaluationOf(['e2e4', { cp: 0 }]), PERFECT, seeded(1)).isBetter, false);
});

test('a quick mate is better than a slow one, and a slow loss better than a quick one', () => {
  const [win, loss] = [(mate: number): Score => ({ mate, winner: 'white' }), (mate: number): Score => ({ mate, winner: 'black' })];
  equal(played(WHITE, evaluationOf(['e2e4', { cp: 9000 }], ['d2d4', win(5)], ['c2c4', win(2)])), 'c2c4');
  equal(played(WHITE, evaluationOf(['e2e4', loss(1)], ['d2d4', loss(4)])), 'd2d4');
});

test('the larger the errors, the more often a worse move is played', () => {
  const evaluation = evaluationOf(['e2e4', { cp: 50 }], ['d2d4', { cp: 0 }]);
  const worseShare = (inaccuracy: number): number => {
    const random = seeded(2);
    const moves = Array.from({ length: 2000 }, () => played(WHITE, evaluation, { ...PERFECT, inaccuracy }, random));
    return moves.filter(move => move === 'd2d4').length / moves.length;
  };
  const [small, large] = [worseShare(20), worseShare(100)];
  equal(small > 0.04 && small < 0.12, true, String(small));
  equal(large > 0.33 && large < 0.42, true, String(large));
});

test('a careless move is any legal one, and then the computer does not know who is better', () => {
  const random = seeded(3);
  const choices = Array.from({ length: 1000 }, () =>
    chooseMove(WHITE, evaluationOf(['e2e4', { cp: 50 }]), { ...PERFECT, carelessness: 1 }, random),
  );
  equal(new Set(choices.map(({ move }) => makeUci(move))).size, 20);
  equal(choices.every(({ isBetter }) => isBetter === undefined), true);
});

test('the rules engine has the last word: a move that it does not allow is never played', () => {
  equal(played(WHITE, evaluationOf(['e2e5', { cp: 900 }], ['d2d4', { cp: 0 }])), 'd2d4');
  const only = chooseMove(WHITE, evaluationOf(['e2e5', { cp: 900 }]), PERFECT, seeded(4)).move;
  equal(WHITE.isLegal(only), true);
});
