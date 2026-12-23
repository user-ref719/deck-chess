import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { Position } from 'rules';
import { hiddenRows, isBeingRevealed, REVEAL_MS } from '../src/reveal.ts';

const START = Position.fromSetups('KQRBBNNR', 'NRKBBQRN');
const rows = (...arguments_: Parameters<typeof hiddenRows>): string[] =>
  hiddenRows(...arguments_).map(({ side, pieces }) => `${side} ${pieces.join('')}`);

test('a player sees only the opponent’s setup being turned over, from the own side of the board', () => {
  deepEqual(rows(START, 'white', 'white'), ['top nrkbbqrn']);
  deepEqual(rows(START, 'black', 'black'), ['top RNNBBRQK']);
});

test('two people at one screen see both setups being turned over', () => {
  deepEqual(rows(START, 'white', undefined), ['top nrkbbqrn', 'bottom KQRBBNNR']);
});

test('the reveal takes less than a second, and whoever comes later has missed it', () => {
  equal(REVEAL_MS, 950);
  equal(isBeingRevealed(1000, 1000), true);
  equal(isBeingRevealed(1000, 1949), true);
  equal(isBeingRevealed(1000, 1950), false);
  equal(isBeingRevealed(undefined, 1000), false);
});
