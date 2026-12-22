import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Position } from '../src/index.ts';
import { castlingUcis, legalUcis, playAll, uci } from './support/moves.ts';

const boardAfter = (fen: string, move: string): string =>
  Position.fromFen(fen).play(uci(move)).toFen().split(' ')[0] ?? '';

const castlingFrom = (fen: string): string[] => castlingUcis(Position.fromFen(fen));

describe('results of relative castling', () => {
  const cases = [
    { name: 'classical short', fen: '4k3/8/8/8/8/8/8/4K2R w H - 0 1', move: 'e1h1', board: '4k3/8/8/8/8/8/8/5RK1' },
    { name: 'classical long', fen: '4k3/8/8/8/8/8/8/R3K3 w A - 0 1', move: 'e1a1', board: '4k3/8/8/8/8/8/8/2KR4' },
    { name: 'king b1, rook g1', fen: '4k3/8/8/8/8/8/8/1K4R1 w G - 0 1', move: 'b1g1', board: '4k3/8/8/8/8/8/8/2RK4' },
    { name: 'black, king b8, rook g8', fen: '1k4r1/8/8/8/8/8/8/4K3 b g - 0 1', move: 'b8g8', board: '2rk4/8/8/8/8/8/8/4K3' },
    { name: 'king g1, rook b1', fen: '4k3/8/8/8/8/8/8/1R4K1 w B - 0 1', move: 'g1b1', board: '4k3/8/8/8/8/8/8/4KR2' },
    { name: 'king a1, rook h1', fen: '4k3/8/8/8/8/8/8/K6R w H - 0 1', move: 'a1h1', board: '4k3/8/8/8/8/8/8/1RK5' },
  ];
  for (const { name, fen, move, board } of cases) {
    test(name, () => {
      deepEqual(castlingFrom(fen), [move]);
      equal(boardAfter(fen, move), board);
    });
  }

  test('castling updates turn, counters, rights and en passant square', () => {
    const position = Position.fromFen('4k3/8/8/8/3pP3/8/8/R3K2R b HA e3 0 7');
    equal(playAll(position, 'e8e7 e1h1').toFen(), '8/4k3/8/8/3pP3/8/8/R4RK1 b - - 2 8');
    equal(
      Position.fromFen('r3k2r/8/8/8/8/8/8/R3K2R b HAha - 4 7').play(uci('e8a8')).toFen(),
      '2kr3r/8/8/8/8/8/8/R3K2R w HA - 5 8',
    );
  });

  test('the king-moves-two-squares encoding is not a legal move', () => {
    const position = Position.fromFen('4k3/8/8/8/8/8/8/4K2R w H - 0 1');
    equal(position.isLegal(uci('e1g1')), false);
    throws(() => position.play(uci('e1g1')), /Illegal move/);
  });
});

describe('condition 1: at least two empty squares between king and rook', () => {
  test('not when the rook is one or two squares away', () => {
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/3KR3 w E - 0 1'), []);
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/3K1R2 w F - 0 1'), []);
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/2RK4 w C - 0 1'), []);
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/1R1K4 w B - 0 1'), []);
  });

  test('allowed from three squares away', () => {
    deepEqual(castlingFrom('4k3/8/8/8/8/8/8/3K2R1 w G - 0 1'), ['d1g1']);
    deepEqual(castlingFrom('4k3/8/8/8/8/8/8/R2K4 w A - 0 1'), ['d1a1']);
  });

  test('not when any square between is occupied, by either colour', () => {
    for (const rank of ['1KN3R1', '1K1N2R1', '1K2N1R1', '1K3NR1', '1K3nR1']) {
      deepEqual(castlingFrom(`7k/8/8/8/8/8/8/${rank} w G - 0 1`), [], rank);
    }
  });

  test('pieces outside the path do not matter', () => {
    deepEqual(castlingFrom('7k/8/8/8/8/8/8/NK4RB w G - 0 1'), ['b1g1']);
  });
});

describe('condition 2: neither the king nor that rook has moved', () => {
  const start = Position.fromFen('1r3k1r/p6p/8/8/8/8/P6P/R3K2R w HAhb - 0 1');

  test('a king that moved and came back cannot castle', () => {
    deepEqual(castlingUcis(playAll(start, 'e1e2 h7h6 e2e1 h6h5')), []);
  });

  test('a rook that moved and came back cannot castle, the other one can', () => {
    deepEqual(castlingUcis(playAll(start, 'h1g1 h7h6 g1h1 h6h5')), ['e1a1']);
  });

  test('a rook captured on its square loses the right, even if another rook arrives there', () => {
    const position = Position.fromFen('4k3/8/8/8/8/6n1/8/R3K2R b HA - 0 1');
    equal(position.play(uci('g3h1')).toFen().split(' ')[2], 'A');
    deepEqual(castlingUcis(playAll(position, 'g3h1 a1a7 h1g3 a7h7 g3f5 h7h1 f5e3')), []);
  });

  test('a king capturing the opposing rook removes that right', () => {
    const position = Position.fromFen('r3k3/1K6/8/8/8/8/8/8 w a - 0 1');
    equal(position.play(uci('b7a8')).toFen(), 'K3k3/8/8/8/8/8/8/8 b - - 0 1');
  });
});

describe('condition 3: no attacked square on the way of the king', () => {
  // King b1 castles with the rook on g1: it starts on b1, passes c1 and lands on d1.
  const withBlackRookOn = (rank8: string): string => `${rank8}/7k/8/8/8/8/8/1K4R1 w G - 0 1`;

  test('not while in check', () => deepEqual(castlingFrom(withBlackRookOn('1r6')), []));
  test('not through an attacked square', () => deepEqual(castlingFrom(withBlackRookOn('2r5')), []));
  test('not onto an attacked square', () => deepEqual(castlingFrom(withBlackRookOn('3r4')), []));

  test('attacks on the squares only the rook crosses, or on the rook, do not matter', () => {
    for (const rank8 of ['4r3', '5r2', '6r1']) {
      deepEqual(castlingFrom(withBlackRookOn(rank8)), ['b1g1'], rank8);
    }
    deepEqual(castlingFrom('1r5k/8/8/8/8/8/8/R3K3 w A - 0 1'), ['e1a1']);
  });

  test('not when the departing rook uncovers an attack along the back rank', () => {
    deepEqual(castlingFrom('7k/8/8/8/8/8/8/1K4Rr w G - 0 1'), []);
    deepEqual(castlingFrom('7k/8/8/8/8/8/8/1K4Rb w G - 0 1'), ['b1g1']);
  });
});

describe('two rooks', () => {
  test('one castling move in each direction', () => {
    deepEqual(castlingFrom('4k3/8/8/8/8/8/8/R3K2R w HA - 0 1'), ['e1a1', 'e1h1']);
  });

  test('only the nearer rook when both stand on the same side', () => {
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/K3R2R w HE - 0 1'), ['a1e1']);
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/R2R3K w DA - 0 1'), ['h1d1']);
  });

  test('a nearer rook that is too close still blocks the farther one', () => {
    deepEqual(castlingFrom('8/6k1/8/8/8/8/8/KR5R w HB - 0 1'), []);
  });

  test('the farther rook can castle once the nearer one has left', () => {
    const position = Position.fromFen('7k/7p/8/8/8/8/8/K3R2R w HE - 0 1');
    deepEqual(castlingUcis(playAll(position, 'e1e7 h8g8')), ['a1h1']);
  });
});

test('mirroring the board left to right mirrors the legal moves', () => {
  const mirrorRank = (rank: string): string => [...rank].reverse().join('');
  const mirrorFiles = (text: string): string =>
    text.replace(/[a-h]/g, file => String.fromCharCode('a'.charCodeAt(0) + 'h'.charCodeAt(0) - file.charCodeAt(0)));
  const ranks = ['k3r2r', '8', '8', '3b4', '8', '8', '8', '1K1R2R1'];
  const position = Position.fromFen(`${ranks.join('/')} w GDhe - 0 1`);
  const mirrored = Position.fromFen(`${ranks.map(mirrorRank).join('/')} w EBda - 0 1`);
  deepEqual(legalUcis(mirrored), legalUcis(position).map(mirrorFiles).sort());
});
