import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../src/match.ts';
import { matchPgn } from '../src/pgn.ts';

const DATE = new Date('2026-12-22T20:00:00Z');

test('a PGN names the players, the start position and how the game ended', () => {
  const match = new Match({ white: 'RKBQBNNR', black: 'RNBQKBNR' }, { initialSeconds: 300, incrementSeconds: 3 }, 0);
  for (const uci of ['g1f3', 'e7e5', 'f1g3', 'd7d5', 'e2e3', 'a7a6', 'g3f5', 'h7h6']) {
    match.play(match.moves.length % 2 === 0 ? 'white' : 'black', uci, 0);
  }
  match.resign('black', 0);
  const names = { white: 'An"na\\', black: 'Boris' };
  equal(
    match.end && matchPgn(match, match.end, names, DATE),
    `[Event "Deck Chess game"]
[Site "?"]
[Date "2026.12.22"]
[Round "-"]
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
  const match = new Match({ white: 'RNBQKBNR', black: 'RNBQKBNR' }, { initialSeconds: 60, incrementSeconds: 0 }, 0);
  match.checkFlag(60_000);
  const pgn = match.end && matchPgn(match, match.end, { white: 'A', black: 'B' }, DATE);
  equal(pgn?.endsWith('[Termination "time forfeit"]\n\n0-1\n'), true);
});
