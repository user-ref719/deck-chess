import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import type { PlayedGame } from 'rules';
import { setupContext } from '../src/setupContext.ts';
import { EMPTY_DRAFT } from '../src/setupDraft.ts';

const GAMES: PlayedGame[] = [
  { setups: ['RNBQKBNR', 'KRRBNBNQ'], white: 1, winner: 0 },
  { setups: ['NRKBBQRN', 'RNBQKBNR'], white: 0, winner: null },
];

test('the first game starts with an empty board and without a colour', () => {
  const { color, firstDraft, barredFiles, ownSetups, opponentSetups } = setupContext([], 4, 0);
  deepEqual([color, firstDraft, barredFiles, ownSetups, opponentSetups], [undefined, EMPTY_DRAFT, [], [], []]);
});

test("later both players' earlier setups are known, the latest one first", () => {
  const { color, ownSetups, opponentSetups } = setupContext(GAMES, 4, 1);
  equal(color, 'white');
  deepEqual(ownSetups, [{ gameNumber: 2, code: 'RNBQKBNR' }, { gameNumber: 1, code: 'KRRBNBNQ' }]);
  deepEqual(opponentSetups, [{ gameNumber: 2, code: 'NRKBBQRN' }, { gameNumber: 1, code: 'RNBQKBNR' }]);
  equal(setupContext(GAMES, 4, 0).color, 'black');
});

test('in a series the previous setup waits without its king, and used king files are barred', () => {
  const { firstDraft, barredFiles, opponentBarredFiles } = setupContext(GAMES, 4, 0);
  equal(firstDraft, 'NR1BBQRN');
  deepEqual([barredFiles, opponentBarredFiles], [[2, 4], [0, 4]]);
});

test('in free play the previous setup is complete, and nothing is barred', () => {
  const { firstDraft, barredFiles, opponentBarredFiles } = setupContext(GAMES, null, 0);
  deepEqual([firstDraft, barredFiles, opponentBarredFiles], ['NRKBBQRN', [], []]);
});
