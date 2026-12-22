import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { backRankFile, setupBoardConfig } from '../src/setupBoardConfig.ts';

test("the board shows only the player's own pieces", () => {
  equal(setupBoardConfig('R11K1111', 'white').fen, '8/8/8/8/8/8/PPPPPPPP/R11K1111');
  equal(setupBoardConfig('R11K1111', 'black').fen, 'r11k1111/pppppppp/8/8/8/8/8/8');
});

test('placed pieces may go to every other square of the back rank', () => {
  const dests = setupBoardConfig('R11K1111', 'black').movable?.dests;
  deepEqual([...(dests?.keys() ?? [])], ['a8', 'd8']);
  deepEqual(dests?.get('d8'), ['a8', 'b8', 'c8', 'e8', 'f8', 'g8', 'h8']);
});

test('only squares of the own back rank belong to a setup', () => {
  equal(backRankFile('white', 'h1'), 7);
  equal(backRankFile('white', 'h2'), undefined);
  equal(backRankFile('white', 'h8'), undefined);
  equal(backRankFile('black', 'a8'), 0);
});
