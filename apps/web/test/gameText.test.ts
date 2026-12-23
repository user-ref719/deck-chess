import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { endText, moveRows, numberedMove, scoreText } from '../src/gameText.ts';

test('moves are listed in pairs, the last one possibly without an answer', () => {
  deepEqual(moveRows([]), []);
  deepEqual(moveRows(['e4', 'e5', 'Nf3']), [
    { number: 1, white: 'e4', black: 'e5' },
    { number: 2, white: 'Nf3', black: undefined },
  ]);
});

test('results name the reason and the winner', () => {
  const mate = { reason: 'checkmate', winner: 'black' } as const;
  equal(`${scoreText(mate)} ${endText(mate)}`, '0–1 Checkmate · Black wins');
  const draw = { reason: 'fiftyMoveRule', winner: undefined } as const;
  equal(`${scoreText(draw)} ${endText(draw)}`, '½–½ 50-move rule · Draw');
});

test('a move is written with its number', () => {
  deepEqual([1, 2, 3].map(moveCount => numberedMove(['e4', 'e5', 'Nf3'], moveCount)), ['1. e4', '1… e5', '2. Nf3']);
});
