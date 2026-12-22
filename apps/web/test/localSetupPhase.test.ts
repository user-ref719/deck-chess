import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { LocalSetupPhase } from '../src/localSetupPhase.ts';
import { SetupLibrary } from '../src/setupLibrary.ts';

const names = (phase: LocalSetupPhase): string[] => phase.savedSetups().map(({ name }) => name);

test('one player builds first, then the other, and then both setups are known', () => {
  const phase = new LocalSetupPhase(new SetupLibrary(undefined));
  equal(phase.builder, 0);
  equal(phase.submit('RNBQKBNR'), undefined);
  equal(phase.builder, 1);
  deepEqual(phase.submit('BKNNQBRR'), ['RNBQKBNR', 'BKNNQBRR']);
});

test('the second player does not see what the first one has just saved, but keeps the rest of the library', () => {
  const library = new SetupLibrary(undefined);
  library.save('Old', 'RNBQKBNR');
  const phase = new LocalSetupPhase(library);
  library.save('By first', 'BKNNQBRR');
  deepEqual(names(phase), ['Old', 'By first']);
  equal(phase.hidesSavedSetups, false);

  phase.submit('BKNNQBRR');
  equal(phase.hidesSavedSetups, true);
  library.save('By second', 'NRKBBQRN');
  deepEqual(names(phase), ['Old', 'By second']);

  phase.submit('NRKBBQRN');
  deepEqual(names(new LocalSetupPhase(library)), ['Old', 'By first', 'By second']);
});
