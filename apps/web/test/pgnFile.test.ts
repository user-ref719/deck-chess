import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { pgnFileName } from '../src/pgnFile.ts';

test('a file is named after the day and what is in it', () => {
  const pgn = '[Event "Deck Chess free play"]\n[Date "2026.12.23"]\n[White "Anna [Date \\"x\\"]"]\n\n1. e4 1-0\n';
  equal(pgnFileName(pgn, 'game-2'), 'deck-chess-2026-12-23-game-2.pgn');
  equal(pgnFileName(`${pgn}\n${pgn.replace('23', '24')}`, '2-games'), 'deck-chess-2026-12-23-2-games.pgn');
});

test('a game without a date can be downloaded too', () => {
  equal(pgnFileName('1. e4 1-0', 'game-1'), 'deck-chess-game-1.pgn');
});
