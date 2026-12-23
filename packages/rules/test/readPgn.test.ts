import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { gamePgn, makeUci, readPgn } from '../src/index.ts';

const readable = (pgn: string): { fen: string; moves: string[] } => {
  const reading = readPgn(pgn);
  if ('problem' in reading) throw new Error(`${reading.problem}: ${reading.text}`);
  return { fen: reading.start.toFen(), moves: reading.moves.map(makeUci) };
};

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RKBQBNNR w Hha - 0 1';

test('a PGN of this site is read back as it was written', () => {
  const pgn = gamePgn({
    names: { white: 'An"na\\', black: 'Boris' },
    startFen: START,
    sans: ['Nf3', 'e5', 'd3', 'd5', 'Bb4', 'Bxb4'],
    outcome: { reason: 'resignation', winner: 'white' },
    gameNumber: 1,
    seriesLength: 4,
    timeControl: null,
    date: new Date('2026-12-22T20:00:00Z'),
  });
  deepEqual(readable(pgn), { fen: START, moves: ['g1f3', 'e7e5', 'd2d3', 'd7d5', 'e1b4', 'f8b4'] });
});

test('without a start position the classical one counts; comments and variations are left out', () => {
  const { fen, moves } = readable('1. e4 {best by test} e5 (1... c5 2. Nf3) 2. Nf3 $1 Nc6 3. Bc4 Bc5 4. O-O *');
  equal(fen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1');
  deepEqual(moves, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1h1']);
});

test('what cannot be read is named', () => {
  deepEqual(readPgn(''), { problem: 'noGame', text: '' });
  deepEqual(readPgn('1. e4 e5 2. Ke3 *'), { problem: 'illegalMove', text: 'Ke3' });
  deepEqual(readPgn('[FEN "nonsense"]\n\n*'), { problem: 'badStart', text: 'nonsense' });
});
