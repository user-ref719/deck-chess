import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_NAME_LENGTH } from '../src/setupLibrary.ts';
import { lastPieceText, playedSetupName, readSetupCode, setupNotes } from '../src/setupText.ts';

test('a pasted code may contain spaces and small letters, but must be a setup', () => {
  equal(readSetupCode(' nrkb bqrn\n'), 'NRKBBQRN');
  for (const text of ['', 'RNBQKBN', 'RNBQQBNR', 'hello', 'RNBQKBNRR']) equal(readSetupCode(text), undefined, text);
});

test('unusual setups get a note once they are complete', () => {
  deepEqual(setupNotes('RNBQKBNR'), []);
  deepEqual(setupNotes('KRRBNBNQ'), [
    'Both bishops stand on squares of the same colour.',
    'The king does not stand between the rooks.',
  ]);
  deepEqual(setupNotes('KRRBNBN1'), []);
});

test('a played setup is named after player and game, also when the player has a long name', () => {
  equal(playedSetupName('Boris', 2), 'Boris, game 2');
  const long = playedSetupName('B'.repeat(MAX_NAME_LENGTH), 12);
  equal(long.length, MAX_NAME_LENGTH);
  equal(long.endsWith('B, game 12'), true);
});

test('the last piece in the pocket is named, and the king with the files it cannot use', () => {
  equal(lastPieceText(['K', 'Q'], [0]), undefined);
  equal(lastPieceText([], [0]), undefined);
  equal(lastPieceText(['N'], [0]), 'Place your knight.');
  equal(lastPieceText(['K'], []), 'Place your king.');
  equal(lastPieceText(['K'], [0, 6]), 'Place your king. You can’t use a or g again.');
});
