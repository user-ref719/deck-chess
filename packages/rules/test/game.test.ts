import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Game, Position } from '../src/index.ts';
import { uci } from './support/moves.ts';

const playedGame = (start: Position, moves: string): Game => {
  const game = new Game(start);
  for (const move of moves.split(' ')) game.play(uci(move));
  return game;
};

describe('end of the game', () => {
  test('checkmate', () => {
    const game = playedGame(Position.fromSetups('RNBQKBNR', 'RNBQKBNR'), 'f2f3 e7e5 g2g4 d8h4');
    deepEqual(game.position.end(), { reason: 'checkmate', winner: 'black' });
    throws(() => game.play(uci('a2a3')), /over/);
  });

  test('stalemate', () => {
    deepEqual(Position.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').end(), { reason: 'stalemate', winner: undefined });
  });

  test('insufficient material, including two bishops on the same colour', () => {
    const end = { reason: 'insufficientMaterial', winner: undefined };
    deepEqual(Position.fromFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1').end(), end);
    deepEqual(Position.fromFen('4k3/8/8/8/8/8/8/4KN2 w - - 0 1').end(), end);
    deepEqual(Position.fromFen('4k3/8/8/8/8/8/8/B1B1K3 w - - 0 1').end(), end);
    equal(Position.fromFen('4k3/8/8/8/8/8/8/BB2K3 w - - 0 1').end(), undefined);
  });
});

describe('claimable draws', () => {
  const shuffle = 'g1f3 g8f6 f3g1 f6g8';

  test('threefold repetition, counting the starting position', () => {
    const start = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
    equal(playedGame(start, `${shuffle} g1f3 g8f6 f3g1`).claimableDraw(), undefined);
    equal(playedGame(start, `${shuffle} ${shuffle}`).claimableDraw(), 'threefoldRepetition');
  });

  test('positions with different castling rights are not repetitions', () => {
    const start = Position.fromFen('4k2r/7p/8/8/8/8/P7/4K2R w Hh - 0 1');
    const kingsOut = 'e1e2 e8e7 e2e1 e7e8';
    equal(playedGame(start, `${kingsOut} ${kingsOut}`).claimableDraw(), undefined);
    equal(playedGame(start, `${kingsOut} ${kingsOut} ${kingsOut}`).claimableDraw(), 'threefoldRepetition');
  });

  test('fifty moves without a capture or pawn move', () => {
    const start = Position.fromFen('4k3/8/8/8/8/8/8/R3K3 w - - 98 80');
    equal(playedGame(start, 'a1a2').claimableDraw(), undefined);
    equal(playedGame(start, 'a1a2 e8e7').claimableDraw(), 'fiftyMoveRule');
  });

  test('checkmate comes before the fifty-move rule', () => {
    const game = playedGame(Position.fromFen('7k/8/6K1/8/8/8/8/R7 w - - 99 80'), 'a1a8');
    deepEqual(game.position.end(), { reason: 'checkmate', winner: 'white' });
    equal(game.claimableDraw(), undefined);
  });
});
