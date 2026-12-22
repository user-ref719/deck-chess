import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { gamePgn, type PgnGame } from '../src/index.ts';

const GAME: PgnGame = {
  names: { white: 'An"na\\', black: 'Boris' },
  startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RKBQBNNR w Hha - 0 1',
  sans: ['Nf3', 'e5', 'Ng3', 'd5', 'e3', 'a6', 'Nf5', 'h6'],
  outcome: { reason: 'resignation', winner: 'white' },
  gameNumber: 3,
  seriesLength: 4,
  timeControl: { initialSeconds: 300, incrementSeconds: 3 },
  date: new Date('2026-12-22T20:00:00Z'),
};

test('a PGN names the series, the players, the start position and how the game ended', () => {
  equal(
    gamePgn(GAME),
    `[Event "Deck Chess series of 4 games"]
[Site "?"]
[Date "2026.12.22"]
[Round "3"]
[White "An\\"na\\\\"]
[Black "Boris"]
[Result "1-0"]
[Variant "Deck Chess"]
[SetUp "1"]
[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RKBQBNNR w Hha - 0 1"]
[TimeControl "300+3"]
[Termination "normal"]

1. Nf3 e5 2. Ng3 d5 3. e3 a6 4. Nf5 h6 1-0
`,
  );
});

test('a game without moves still has a result', () => {
  const pgn = gamePgn({ ...GAME, sans: [], outcome: { reason: 'timeout', winner: undefined } });
  equal(pgn.endsWith('[Termination "time forfeit"]\n\n1/2-1/2\n'), true);
});

test('a game of free play may have no clocks', () => {
  const pgn = gamePgn({ ...GAME, seriesLength: null, timeControl: null });
  equal(pgn.startsWith('[Event "Deck Chess free play"]\n'), true);
  equal(pgn.includes('[TimeControl "-"]'), true);
});
