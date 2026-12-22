import { equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Position } from '../src/index.ts';

const perft = (position: Position, depth: number): number => {
  const moves = position.legalMoves();
  if (depth === 1) return moves.length;
  return moves.reduce((total, move) => total + perft(position.play(move), depth - 1), 0);
};

interface PerftCase {
  name: string;
  fen: string;
  /** Published node counts for depth 1, 2, 3, ... */
  counts: number[];
}

const allDepths: PerftCase[] = [
  {
    name: 'start position',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    counts: [20, 400, 8902, 197281],
  },
  {
    name: 'Kiwipete',
    fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    counts: [48, 2039, 97862, 4085603],
  },
  {
    name: 'en passant pins',
    fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
    counts: [14, 191, 2812, 43238, 674624],
  },
  {
    name: 'promotions with castling',
    fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
    counts: [6, 264, 9467, 422333],
  },
  {
    name: 'promotion by capture',
    fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    counts: [44, 1486, 62379, 2103487],
  },
  {
    name: 'symmetrical middlegame',
    fen: 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
    counts: [46, 2079, 89890],
  },
];

const deepestOnly = [
  { name: 'short castling gives check', fen: '5k2/8/8/8/8/8/8/4K2R w K - 0 1', depth: 6, count: 661072 },
  { name: 'long castling gives check', fen: '3k4/8/8/8/8/8/8/R3K3 w Q - 0 1', depth: 6, count: 803711 },
  { name: 'castling rights lost', fen: 'r3k2r/1b4bq/8/8/8/8/7B/R3K2R w KQkq - 0 1', depth: 4, count: 1274206 },
  { name: 'castling prevented', fen: 'r3k2r/8/3Q4/8/8/5q2/8/R3K2R b KQkq - 0 1', depth: 4, count: 1720476 },
];

describe('perft matches the published counts of classical chess', () => {
  for (const { name, fen, counts } of allDepths) {
    counts.forEach((count, index) => {
      test(`${name}, depth ${index + 1}`, () => {
        equal(perft(Position.fromFen(fen), index + 1), count);
      });
    });
  }
  for (const { name, fen, depth, count } of deepestOnly) {
    test(`${name}, depth ${depth}`, () => {
      equal(perft(Position.fromFen(fen), depth), count);
    });
  }
});
