import { deepEqual, equal, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { ChessClock } from '../src/chessClock.ts';

const START = 1000;
const newClock = (): ChessClock => new ChessClock({ initialSeconds: 60, incrementSeconds: 2 }, START);

test('neither clock runs before the start', () => {
  const clock = newClock();
  deepEqual(clock.reading(0), { whiteMs: 60_000, blackMs: 60_000, running: 'white', startsInMs: 1000 });
  equal(clock.flagFallsAt, START + 60_000);
});

test('only the clock of the player to move runs; a move adds the increment', () => {
  const clock = newClock();
  clock.press(START + 10_000);
  deepEqual(clock.reading(START + 15_000), { whiteMs: 52_000, blackMs: 55_000, running: 'black', startsInMs: 0 });
  clock.press(START + 15_000);
  equal(clock.remaining('black', START + 99_000), 57_000);
  equal(clock.flagFallsAt, START + 15_000 + 52_000);
});

test('the flag falls exactly when the time is used up', () => {
  const clock = newClock();
  equal(clock.flagged(START + 59_999), undefined);
  equal(clock.flagged(START + 60_000), 'white');
  equal(clock.remaining('white', START + 70_000), 0);
});

test('a stopped clock keeps its times', () => {
  const clock = newClock();
  clock.stop(START + 5000);
  deepEqual(clock.reading(START + 50_000), { whiteMs: 55_000, blackMs: 60_000, running: null, startsInMs: 0 });
  equal(clock.flagged(START + 90_000), undefined);
  throws(() => clock.press(START + 6000), /stopped/);
});
