import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Game, Position } from '../src/index.ts';
import { uci } from './support/moves.ts';

const CLASSICAL = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
const KNIGHTS_OUT_AND_BACK = 'g1f3 g8f6 f3g1 f6g8';

const draw = (reason: string): unknown => ({ reason, winner: undefined });

const repeat = (moves: string, times: number): string => Array.from({ length: times }, () => moves).join(' ');

const playedGame = (start: Position, moves: string): Game => {
  const game = new Game(start);
  for (const move of moves.split(' ')) game.play(uci(move));
  return game;
};

const gameFromFen = (fen: string): Game => new Game(Position.fromFen(fen));

describe('checkmate and stalemate', () => {
  test('checkmate ends the game', () => {
    const game = playedGame(CLASSICAL, 'f2f3 e7e5 g2g4 d8h4');
    deepEqual(game.end(), { reason: 'checkmate', winner: 'black' });
    throws(() => game.play(uci('a2a3')), /over/);
  });

  test('stalemate ends the game', () => {
    deepEqual(gameFromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').end(), draw('stalemate'));
  });
});

describe('insufficient material', () => {
  test('ends the game when neither side can ever give checkmate', () => {
    for (const rank1 of ['4K3', '4KN2', '4KB2', 'b1B1K3']) {
      deepEqual(gameFromFen(`4k3/8/8/8/8/8/8/${rank1} w - - 0 1`).end(), draw('insufficientMaterial'), rank1);
    }
  });

  test('two bishops on the same colour against a lone king', () => {
    for (const [whiteBishops, blackBishops] of [['B1B1K3', '4k3'], ['1B1BK3', '4k3'], ['4K3', 'b1b1k3'], ['4K3', '1b1bk3']]) {
      const fen = `${blackBishops}/8/8/8/8/8/8/${whiteBishops} w - - 0 1`;
      deepEqual(gameFromFen(fen).end(), draw('insufficientMaterial'), fen);
    }
  });

  test('the game ends at the capture that leaves only same-coloured bishops', () => {
    const game = gameFromFen('4k3/8/8/8/8/8/3n4/B1B1K3 w - - 0 1');
    equal(game.end(), undefined);
    game.play(uci('e1d2'));
    deepEqual(game.end(), draw('insufficientMaterial'));
    throws(() => game.play(uci('e8e7')), /over/);
  });

  test('does not apply while checkmate is still possible', () => {
    for (const ranks of ['8/BB2K3', '8/B1B1K1n1', '5P2/B1B1K3', '8/4KNn1', '8/4KNN1', '8/4KR2']) {
      equal(gameFromFen(`4k3/8/8/8/8/8/${ranks} w - - 0 1`).end(), undefined, ranks);
    }
  });
});

describe('whether one player could still give checkmate', () => {
  const canWhiteMate = (blackRank: string, whiteRank: string): boolean =>
    Position.fromFen(`${blackRank}/8/8/8/8/8/8/${whiteRank} w - - 0 1`).hasMatingMaterial('white');

  test('not with a lone king, a lone minor piece or bishops on one colour', () => {
    for (const white of ['4K3', '4KN2', '4KB2', 'B1B1K3']) equal(canWhiteMate('q3k3', white), false, white);
  });

  test('a lone minor piece is enough when the opponent has pieces that can stand in the way', () => {
    equal(canWhiteMate('r3k3', '4KN2'), true);
    equal(canWhiteMate('n3k3', '4KB2'), true);
    equal(canWhiteMate('1b2k3', '4KB2'), true);
    equal(canWhiteMate('b3k3', '4KB2'), false);
  });

  test('always with a queen, a rook, a pawn or two bishops on different colours', () => {
    for (const white of ['Q3K3', 'R3K3', 'BB2K3', 'NN2K3']) equal(canWhiteMate('4k3', white), true, white);
    equal(Position.fromFen('4k3/8/8/8/8/8/P7/4K3 w - - 0 1').hasMatingMaterial('white'), true);
  });
});

describe('repetition', () => {
  test('the third occurrence can be claimed, the game continues without a claim', () => {
    equal(playedGame(CLASSICAL, `${KNIGHTS_OUT_AND_BACK} g1f3 g8f6 f3g1`).claimableDraw('black'), undefined);
    const game = playedGame(CLASSICAL, repeat(KNIGHTS_OUT_AND_BACK, 2));
    equal(game.claimableDraw('white'), 'threefoldRepetition');
    equal(game.end(), undefined);
    game.play(uci('e2e4'));
    equal(game.claimableDraw('black'), undefined);
  });

  test('the fifth occurrence ends the game', () => {
    const game = playedGame(CLASSICAL, `${repeat(KNIGHTS_OUT_AND_BACK, 3)} g1f3 g8f6 f3g1`);
    equal(game.end(), undefined);
    game.play(uci('f6g8'));
    deepEqual(game.end(), draw('fivefoldRepetition'));
    equal(game.claimableDraw('white'), undefined);
    throws(() => game.play(uci('e2e4')), /over/);
  });

  test('the occurrences need not follow each other directly', () => {
    const otherKnights = 'b1c3 b8c6 c3b1 c6b8';
    const moves = `${KNIGHTS_OUT_AND_BACK} ${otherKnights} ${KNIGHTS_OUT_AND_BACK} ${otherKnights}`;
    deepEqual(playedGame(CLASSICAL, moves).end(), draw('fivefoldRepetition'));
  });

  test('positions with different castling rights are different', () => {
    const start = Position.fromFen('4k2r/7p/8/8/8/8/P7/4K2R w Hh - 0 1');
    const kingsOutAndBack = 'e1e2 e8e7 e2e1 e7e8';
    equal(playedGame(start, repeat(kingsOutAndBack, 2)).claimableDraw('white'), undefined);
    equal(playedGame(start, repeat(kingsOutAndBack, 3)).claimableDraw('white'), 'threefoldRepetition');
  });

  test('positions differ when en passant was possible the first time', () => {
    const start = Position.fromFen('6k1/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
    const kingsOutAndBack = 'e1e2 g8h8 e2e1 h8g8';
    equal(playedGame(start, `d7d5 ${repeat(kingsOutAndBack, 2)}`).claimableDraw('white'), undefined);
    equal(playedGame(start, `d7d5 ${repeat(kingsOutAndBack, 3)}`).claimableDraw('white'), 'threefoldRepetition');
  });

  test('en passant that a pin makes illegal does not count as possible', () => {
    const start = Position.fromFen('4r1k1/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
    const moves = `d7d5 ${repeat('e1e2 g8h8 e2e1 h8g8', 2)}`;
    equal(playedGame(start, moves).claimableDraw('white'), 'threefoldRepetition');
  });
});

describe('moves without a capture or pawn move', () => {
  const rookEnding = (halfmoves: number): Position => Position.fromFen(`4k3/8/8/8/8/8/P7/R3K3 w - - ${halfmoves} 90`);

  test('50 by each side can be claimed, the game continues without a claim', () => {
    equal(playedGame(rookEnding(98), 'a1b1').claimableDraw('black'), undefined);
    const game = playedGame(rookEnding(98), 'a1b1 e8e7');
    equal(game.claimableDraw('white'), 'fiftyMoveRule');
    equal(game.end(), undefined);
    game.play(uci('a2a3'));
    equal(game.claimableDraw('black'), undefined);
  });

  test('75 by each side end the game', () => {
    const game = playedGame(rookEnding(148), 'a1b1');
    equal(game.end(), undefined);
    game.play(uci('e8e7'));
    deepEqual(game.end(), draw('seventyFiveMoveRule'));
    equal(game.claimableDraw('white'), undefined);
    throws(() => game.play(uci('a2a3')), /over/);
  });

  test('checkmate on the last move takes precedence', () => {
    for (const halfmoves of [99, 149]) {
      const game = gameFromFen(`7k/8/6K1/8/8/8/8/R7 w - - ${halfmoves} 90`);
      equal(game.claimableDraw('white', uci('a1a8')), undefined);
      game.play(uci('a1a8'));
      deepEqual(game.end(), { reason: 'checkmate', winner: 'white' });
      equal(game.claimableDraw('black'), undefined);
    }
  });
});

describe('claiming a draw', () => {
  test('ends the game', () => {
    const game = playedGame(CLASSICAL, repeat(KNIGHTS_OUT_AND_BACK, 2));
    game.claimDraw('white');
    deepEqual(game.end(), draw('threefoldRepetition'));
    throws(() => game.play(uci('e2e4')), /over/);
    throws(() => game.claimDraw('white'), /No draw/);
  });

  test('only the player to move may claim', () => {
    const game = playedGame(CLASSICAL, repeat(KNIGHTS_OUT_AND_BACK, 2));
    equal(game.claimableDraw('black'), undefined);
    throws(() => game.claimDraw('black'), /No draw/);
    equal(game.end(), undefined);
  });

  test('for the threefold repetition that the next move will create', () => {
    const game = playedGame(CLASSICAL, `${KNIGHTS_OUT_AND_BACK} g1f3 g8f6 f3g1`);
    equal(game.claimableDraw('black'), undefined);
    equal(game.claimableDraw('black', uci('f6d5')), undefined);
    equal(game.claimableDraw('white', uci('f6g8')), undefined);
    game.claimDraw('black', uci('f6g8'));
    deepEqual(game.end(), draw('threefoldRepetition'));
  });

  test('for the 50th move that is about to be played', () => {
    const game = gameFromFen('4k3/8/8/8/8/8/P7/R3K3 w - - 99 90');
    equal(game.claimableDraw('white'), undefined);
    equal(game.claimableDraw('white', uci('a2a3')), undefined);
    game.claimDraw('white', uci('a1b1'));
    deepEqual(game.end(), draw('fiftyMoveRule'));
  });

  test('a claim without grounds or with an illegal move leaves the game as it was', () => {
    const game = new Game(CLASSICAL);
    throws(() => game.claimDraw('white'), /No draw/);
    throws(() => game.claimDraw('white', uci('g1f3')), /No draw/);
    throws(() => game.claimDraw('white', uci('g1g5')), /Illegal move/);
    equal(game.end(), undefined);
    equal(game.position.toFen(), CLASSICAL.toFen());
  });
});
