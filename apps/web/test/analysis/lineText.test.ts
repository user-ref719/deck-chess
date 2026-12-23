import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { parseUciMove, Position } from 'rules';
import { readableLine } from '../../src/analysis/lineText.ts';

test('a continuation is written with numbers, its first move apart', () => {
  const start = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
  deepEqual(readableLine(start, ['e2e4', 'e7e5', 'g1f3']), {
    move: parseUciMove('e2e4'), first: '1. e4', rest: 'e5 2. Nf3',
  });
  const move = parseUciMove('e2e4');
  if (move) equal(readableLine(start.play(move), ['e7e5'])?.first, '1… e5');
  equal(readableLine(start, ['e2e5']), undefined);
  equal(readableLine(start, []), undefined);
});
