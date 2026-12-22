import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { makeUci, Position } from 'rules';
import { boardDests, type BoardKey, movesForDrop, shownSquares } from '../src/boardMoves.ts';

const dropped = (fen: string, from: BoardKey, to: BoardKey): string[] => {
  const position = Position.fromFen(fen);
  return movesForDrop(position, position.legalMoves(), from, to).map(makeUci);
};

describe('castling on the board', () => {
  const kingB1RookG1 = '4k3/8/8/8/8/8/PPPPPPPP/1K4R1 w G - 0 1';

  test('the king may be dropped two squares towards the rook or onto it', () => {
    const position = Position.fromFen(kingB1RookG1);
    deepEqual(boardDests(position, position.legalMoves()).get('b1')?.sort(), ['a1', 'c1', 'd1', 'g1']);
    deepEqual(dropped(kingB1RookG1, 'b1', 'd1'), ['b1g1']);
    deepEqual(dropped(kingB1RookG1, 'b1', 'g1'), ['b1g1']);
  });

  test('one step towards the rook is an ordinary king move', () => {
    deepEqual(dropped(kingB1RookG1, 'b1', 'c1'), ['b1c1']);
  });

  test('the king is shown where it lands', () => {
    const position = Position.fromFen(kingB1RookG1);
    const [castling] = movesForDrop(position, position.legalMoves(), 'b1', 'g1');
    deepEqual(castling && shownSquares(position, castling), ['b1', 'd1']);
  });

  test('without the right to castle neither square is offered', () => {
    const withoutRight = kingB1RookG1.replace(' G ', ' - ');
    deepEqual(dropped(withoutRight, 'b1', 'd1'), []);
    deepEqual(dropped(withoutRight, 'b1', 'g1'), []);
  });
});

test('a promotion is one square on the board but four moves', () => {
  const fen = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
  const position = Position.fromFen(fen);
  deepEqual(boardDests(position, position.legalMoves()).get('a7'), ['a8']);
  deepEqual(dropped(fen, 'a7', 'a8'), ['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n']);
  equal(dropped(fen, 'a1', 'a2').length, 1);
});
