import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { backRankFile, setupBoardConfig, squareHints } from '../src/setupBoardConfig.ts';

test("the board shows only the player's own pieces", () => {
  equal(setupBoardConfig('R11K1111', 'white', []).fen, '8/8/8/8/8/8/PPPPPPPP/R11K1111');
  equal(setupBoardConfig('R11K1111', 'black', []).fen, 'r11k1111/pppppppp/8/8/8/8/8/8');
});

test('placed pieces may go to every other square of the back rank', () => {
  const dests = setupBoardConfig('R11K1111', 'black', []).movable?.dests;
  deepEqual([...(dests?.keys() ?? [])], ['a8', 'd8']);
  deepEqual(dests?.get('d8'), ['a8', 'b8', 'c8', 'e8', 'f8', 'g8', 'h8']);
});

test('the king can neither move nor be swapped onto a barred file; other pieces can', () => {
  const dests = setupBoardConfig('R11K1111', 'white', [0, 7]).movable?.dests;
  deepEqual(dests?.get('d1'), ['b1', 'c1', 'e1', 'f1', 'g1']);
  deepEqual(dests?.get('a1'), ['b1', 'c1', 'e1', 'f1', 'g1', 'h1']);
});

test('barred files are marked as long as the king is in hand, and are no goal for it', () => {
  const marks = (held: string | undefined, draft = '1111111Q') =>
    Object.fromEntries(squareHints(draft, 'white', held, [0, 1, 2, 3, 4, 5]).highlight?.custom ?? []);
  const barred = { a1: 'king-barred', b1: 'king-barred', c1: 'king-barred', d1: 'king-barred', e1: 'king-barred', f1: 'king-barred' };
  deepEqual(marks(undefined), barred);
  deepEqual(marks('K'), { ...barred, g1: 'move-dest', h1: 'move-dest' });
  equal(marks('R').a1, 'king-barred move-dest');
  deepEqual(marks(undefined, '111111KQ'), {});
});

test('only squares of the own back rank belong to a setup', () => {
  equal(backRankFile('white', 'h1'), 7);
  equal(backRankFile('white', 'h2'), undefined);
  equal(backRankFile('white', 'h8'), undefined);
  equal(backRankFile('black', 'a8'), 0);
});
