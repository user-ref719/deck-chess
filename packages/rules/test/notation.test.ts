import { equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CLASSICAL_SETUP,
  fenFromSetups,
  hasSameColoredBishops,
  isKingBetweenRooks,
  isValidSetupCode,
  makeUci,
  Position,
  randomSetupCode,
} from '../src/index.ts';
import { uci } from './support/moves.ts';
import { seededRandom } from './support/random.ts';

const START_BOARD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';

describe('setup codes', () => {
  test('valid codes contain exactly the eight pieces, in any order', () => {
    for (const code of ['RNBQKBNR', 'NRKBBQRN', 'KRRBNBNQ']) equal(isValidSetupCode(code), true, code);
    for (const code of ['', 'RNBQKBN', 'RNBQKBNRR', 'RNBQQBNR', 'rnbqkbnr', 'RNBQKBNP']) {
      equal(isValidSetupCode(code), false, code);
    }
  });

  test('two setups make a starting position', () => {
    equal(Position.fromSetups('RNBQKBNR', 'RNBQKBNR').toFen(), `${START_BOARD} w HAha - 0 1`);
    equal(
      Position.fromSetups('BKNNQBRR', 'RNBQKBNR').toFen(),
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/BKNNQBRR w HGha - 0 1',
    );
    throws(() => fenFromSetups('RNBQKBNR', 'RNBQQBNR'), /Invalid setup code/);
  });

  test('rooks that are too close to the king get no castling right', () => {
    equal(Position.fromSetups('NRKBBQRN', 'KRRBNBNQ').toFen().split(' ')[2], 'G');
  });

  test('unusual setups are recognised', () => {
    equal(hasSameColoredBishops(CLASSICAL_SETUP), false);
    equal(hasSameColoredBishops('BRBQKNNR'), true);
    equal(hasSameColoredBishops('RBNBQKNR'), true);
    equal(isKingBetweenRooks(CLASSICAL_SETUP), true);
    equal(isKingBetweenRooks('KRRBNBNQ'), false);
    equal(isKingBetweenRooks('RRNBQKBN'), false);
  });

  test('random codes are valid and reach every one of the 8! / (2! 2! 2!) = 5040 setups', () => {
    const { below } = seededRandom(1);
    const codes = Array.from({ length: 100_000 }, () => randomSetupCode(() => below(2 ** 32) / 2 ** 32));
    equal(codes.every(isValidSetupCode), true);
    equal(new Set(codes).size, 5040);
  });
});

describe('FEN', () => {
  test('KQkq means the outermost rooks', () => {
    equal(Position.fromFen(`${START_BOARD} w KQkq - 0 1`).toFen(), `${START_BOARD} w HAha - 0 1`);
    equal(Position.fromFen(`${START_BOARD} w Kq - 0 1`).toFen(), `${START_BOARD} w Ha - 0 1`);
  });

  test('rights without a rook or with a displaced king are dropped', () => {
    equal(Position.fromFen('4k3/8/8/8/8/8/4K3/R7 w HA - 0 1').toFen(), '4k3/8/8/8/8/8/4K3/R7 w - - 0 1');
    equal(Position.fromFen('4k3/8/8/8/8/8/8/R3K3 w HA - 0 1').toFen(), '4k3/8/8/8/8/8/8/R3K3 w A - 0 1');
  });

  test('malformed or impossible positions are rejected', () => {
    throws(() => Position.fromFen('not a fen'));
    throws(() => Position.fromFen('8/8/8/8/8/8/8/4K3 w - - 0 1'));
    throws(() => Position.fromFen('4k3/8/8/8/8/8/8/4RK2 w - - 0 1'));
  });
});

describe('SAN of relative castling', () => {
  const cases = [
    { name: 'towards the h-file', fen: '7k/8/8/8/8/8/8/1K4R1 w G - 0 1', san: 'O-O', move: 'b1g1' },
    { name: 'towards the a-file', fen: '7k/8/8/8/8/8/8/1R4K1 w B - 0 1', san: 'O-O-O', move: 'g1b1' },
    { name: 'with check', fen: '2k5/8/8/8/8/8/8/1K4R1 w G - 0 1', san: 'O-O+', move: 'b1g1' },
    { name: 'with mate', fen: '1rkr4/1p1p4/8/8/8/8/8/1K4R1 w G - 0 1', san: 'O-O#', move: 'b1g1' },
  ];
  for (const { name, fen, san, move } of cases) {
    test(name, () => {
      const position = Position.fromFen(fen);
      equal(position.toSan(uci(move)), san);
      equal(makeUci(position.parseSan(san) ?? { from: 0, to: 0 }), move);
    });
  }

  test('castling that is not legal is not parsed', () => {
    const position = Position.fromFen('7k/8/8/8/8/8/8/1K4R1 w G - 0 1');
    equal(position.parseSan('O-O-O'), undefined);
    equal(position.parseSan('Kd1'), undefined);
    throws(() => position.toSan(uci('b1d1')), /Illegal move/);
  });
});

test('a position knows the number of the next move', () => {
  const start = Position.fromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP);
  equal(start.play(uci('e2e4')).fullmoves, 1);
  equal(start.play(uci('e2e4')).play(uci('e7e5')).fullmoves, 2);
});
