import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { readSetupCode, setupNotes } from '../src/setupText.ts';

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
