import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { LocalSetupPhase } from '../src/localSetupPhase.ts';
import { SetupLibrary } from '../src/setupLibrary.ts';

const names = (phase: LocalSetupPhase): string[] => phase.savedSetups().map(({ name }) => name);

test('White builds first, then Black, and then the game starts', () => {
  const phase = new LocalSetupPhase(new SetupLibrary(undefined));
  equal(phase.color, 'white');
  equal(phase.submit('RNBQKBNR'), undefined);
  equal(phase.color, 'black');
  equal(phase.submit('BKNNQBRR')?.toFen(), 'bknnqbrr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAhg - 0 1');
});

test('Black does not see what White has just saved, but keeps the rest of the library', () => {
  const library = new SetupLibrary(undefined);
  library.save('Old', 'RNBQKBNR');
  const phase = new LocalSetupPhase(library);
  library.save('By White', 'BKNNQBRR');
  deepEqual(names(phase), ['Old', 'By White']);
  equal(phase.hidesSavedSetups, false);

  phase.submit('BKNNQBRR');
  equal(phase.hidesSavedSetups, true);
  library.save('By Black', 'NRKBBQRN');
  deepEqual(names(phase), ['Old', 'By Black']);

  phase.submit('NRKBBQRN');
  deepEqual(names(new LocalSetupPhase(library)), ['Old', 'By White', 'By Black']);
});
