import { deepEqual } from 'node:assert/strict';
import { test } from 'node:test';
import type { SeriesLength } from 'rules';
import { LocalPlay } from '../src/localPlay.ts';
import { offlineCues } from '../src/offlineSounds.ts';
import { SetupLibrary } from '../src/setupLibrary.ts';

const SETUPS = ['KQRRBBNN', 'QKRRBBNN', 'QRKRBBNN', 'QRRKBBNN'] as const;

const begin = (seriesLength: SeriesLength | null) => {
  const play = new LocalPlay(seriesLength, new SetupLibrary(undefined), () => 0);
  const heard = (action: () => void): string[] => {
    const before = play.view;
    action();
    return offlineCues(before, play.view).map(({ sound }) => sound);
  };
  const build = (code: string): void => {
    play.submitSetup(code);
    play.submitSetup(code);
  };
  return { play, heard, build };
};

test('the reveal, but not the first setup', () => {
  const { play, heard } = begin(null);
  deepEqual(heard(() => play.submitSetup(SETUPS[0])), []);
  deepEqual(heard(() => play.submitSetup(SETUPS[0])), ['notify']);
});

test('whoever wins, both hear the win; a draw has its own sound; the next game starts silently', () => {
  const { play, heard, build } = begin(null);
  for (const [winner, sound] of [['white', 'win'], ['black', 'win'], [undefined, 'draw']] as const) {
    build(SETUPS[0]);
    deepEqual(heard(() => play.finishGame({ reason: 'agreement', winner })), [sound]);
    deepEqual(heard(() => play.startNextGame()), []);
  }
});

test('the last game of a series sounds like the series, not like the game', () => {
  const { play, heard, build } = begin(4);
  // The colours alternate, so White's wins are shared evenly and the series is drawn.
  const sounds = SETUPS.map((code, index) => {
    if (index > 0) play.startNextGame();
    build(code);
    return heard(() => play.finishGame({ reason: 'checkmate', winner: 'white' })).join();
  });
  deepEqual(sounds, ['win', 'win', 'win', 'draw']);
});

test('leaving a series ends a running game with a win; without a game nothing sounds', () => {
  const { play, heard, build } = begin(4);
  build(SETUPS[0]);
  deepEqual(heard(() => play.leaveSeries(0)), ['win']);
  play.startNextGame();
  deepEqual(heard(() => play.leaveSeries(0)), []);
});
