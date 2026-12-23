import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { makeUci, type NormalMove, parseUciMove, Position } from 'rules';
import { GameRecord } from '../src/gameRecord.ts';

const KNIGHTS_OUT_AND_BACK = 'g1f3 g8f6 f3g1 f6g8';

const uci = (text: string): NormalMove => {
  const move = parseUciMove(text);
  if (!move) throw new Error(`Not a UCI move: ${text}`);
  return move;
};

const classicalGame = (moves: string): GameRecord => {
  const game = new GameRecord(Position.fromSetups('RNBQKBNR', 'RNBQKBNR'));
  for (const move of moves.split(' ')) game.play(uci(move));
  return game;
};

test('a snapshot records the moves in SAN and every position with its last move', () => {
  const { sans, moments, position } = classicalGame('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1h1').snapshot();
  deepEqual(sans, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']);
  equal(moments.length, 8);
  deepEqual(moments[0]?.lastMove, undefined);
  equal(moments[0]?.position.toFen(), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1');
  deepEqual(moments[1]?.lastMove, ['e2', 'e4']);
  equal(moments[1]?.position.toFen(), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b HAha - 0 1');
  deepEqual(moments[7]?.lastMove, ['e1', 'g1']);
  equal(moments[7]?.position, position);
});

test('no move is offered after the game has ended', () => {
  const { end, legalMoves, claim } = classicalGame('f2f3 e7e5 g2g4 d8h4').snapshot();
  deepEqual(end, { reason: 'checkmate', winner: 'black' });
  deepEqual(legalMoves, []);
  deepEqual(claim, { forPosition: false, moves: [] });
});

describe('claiming a draw', () => {
  test('nothing can be claimed at the start', () => {
    deepEqual(classicalGame('e2e4').snapshot().claim, { forPosition: false, moves: [] });
  });

  test('for the position on the board', () => {
    const game = classicalGame(`${KNIGHTS_OUT_AND_BACK} ${KNIGHTS_OUT_AND_BACK}`);
    equal(game.snapshot().claim.forPosition, true);
    game.claimDraw();
    const { end, legalMoves } = game.snapshot();
    deepEqual(end, { reason: 'threefoldRepetition', winner: undefined });
    deepEqual(legalMoves, []);
  });

  test('for the position that the next move would create, without playing it', () => {
    const game = classicalGame(`${KNIGHTS_OUT_AND_BACK} g1f3 g8f6 f3g1`);
    const before = game.snapshot();
    equal(before.claim.forPosition, false);
    deepEqual(before.claim.moves.map(makeUci), ['f6g8']);
    throws(() => game.claimDraw(uci('f6d5')), /No draw/);
    game.claimDraw(uci('f6g8'));
    const after = game.snapshot();
    deepEqual(after.end, { reason: 'threefoldRepetition', winner: undefined });
    deepEqual(after.sans, before.sans);
    equal(after.position.toFen(), before.position.toFen());
  });
});
