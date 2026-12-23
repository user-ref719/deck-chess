import { deepEqual } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type NormalMove, parseUciMove, Position } from 'rules';
import { castlingHints, claimHints, positionConfig, withKingsMarked } from '../src/boardConfig.ts';

const squareClasses = (hints: ReturnType<typeof castlingHints>): string[] =>
  [...(hints.highlight?.custom ?? [])].map(([square, name]) => `${square} ${name}`).sort();

const arrows = (hints: ReturnType<typeof claimHints>): string[] =>
  (hints.drawable?.autoShapes ?? []).map(({ orig, dest }) => `${orig}${dest}`);

describe('castling hints', () => {
  const position = Position.fromFen('4k3/8/8/8/8/8/PPPPPPPP/R3K2R w HA - 0 1');

  test('show where king and rook land, on both sides', () => {
    deepEqual(squareClasses(castlingHints(position, 'e1')), [
      'c1 castling-king',
      'd1 castling-rook',
      'f1 castling-rook',
      'g1 castling-king',
    ]);
  });

  test('appear only while the king is selected', () => {
    deepEqual(squareClasses(castlingHints(position, undefined)), []);
    deepEqual(squareClasses(castlingHints(position, 'h1')), []);
  });
});

test('both kings are marked, together with the castling hints', () => {
  const position = Position.fromFen('1k6/8/8/8/8/8/PPPPPPPP/R3K3 w A - 0 1');
  deepEqual(squareClasses(withKingsMarked(castlingHints(position, 'e1'), position)), [
    'b8 king-start', 'c1 castling-king', 'd1 castling-rook', 'e1 king-start',
  ]);
});

describe('claim hints', () => {
  const position = Position.fromFen('4k3/8/8/8/8/8/8/R3K2N w - - 99 90');
  const moves = ['a1a2', 'a1b1', 'h1g3'].map(parseUciMove).filter((move): move is NormalMove => move !== undefined);

  test('mark every piece that can claim, with arrows once it is clear which one moves', () => {
    const marked = ['a1 claim-origin', 'h1 claim-origin'];
    deepEqual(squareClasses(claimHints(position, moves, undefined)), marked);
    deepEqual(arrows(claimHints(position, moves, undefined)), []);
    deepEqual(squareClasses(claimHints(position, moves, 'a1')), marked);
    deepEqual(arrows(claimHints(position, moves, 'a1')), ['a1a2', 'a1b1']);
  });

  test('show the arrow at once if only one piece can claim', () => {
    deepEqual(arrows(claimHints(position, moves.slice(2), undefined)), ['h1g3']);
  });
});

test('a position in which nothing may be moved gives no piece away to the mouse', () => {
  const position = Position.fromSetups('RNBQKBNR', 'RNBQKBNR');
  const moment = { position, lastMove: undefined };
  const closed = positionConfig(moment, { isActive: false, moves: [], player: undefined });
  deepEqual([closed.draggable, closed.selectable, closed.movable?.dests], [{ enabled: false }, { enabled: false }, new Map()]);
  const open = positionConfig(moment, { isActive: true, moves: position.legalMoves(), player: 'white' });
  deepEqual([open.draggable, open.selectable, open.movable?.dests?.size], [{ enabled: true }, { enabled: true }, 10]);
});
