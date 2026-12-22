import { between } from 'chessops/attacks';
import type { Board } from 'chessops/board';
import type { Chess } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';
import { COLORS, FILE_NAMES, type NormalMove, type Square } from 'chessops/types';
import { opposite, squareFile } from 'chessops/util';

export type CastlingDirection = 'aSide' | 'hSide';

export interface CastlingMove {
  direction: CastlingDirection;
  kingFrom: Square;
  kingTo: Square;
  rookFrom: Square;
  rookTo: Square;
}

const MIN_SQUARES_BETWEEN = 2;

/** Where king and rook would land, or undefined if this rook is too close to ever castle. */
const relativeCastling = (kingFrom: Square, rookFrom: Square): CastlingMove | undefined => {
  if (between(kingFrom, rookFrom).size() < MIN_SQUARES_BETWEEN) return undefined;
  const step = rookFrom > kingFrom ? 1 : -1;
  return {
    direction: step === 1 ? 'hSide' : 'aSide',
    kingFrom,
    kingTo: kingFrom + 2 * step,
    rookFrom,
    rookTo: kingFrom + step,
  };
};

/**
 * Castling rights are the squares of the rooks that may still castle. Rooks that are too close to
 * the king never can, so they are dropped: equal positions must have equal rights.
 */
export const keepUsableRights = (board: Board, rights: SquareSet): SquareSet => {
  let usable = SquareSet.empty();
  for (const color of COLORS) {
    const backrank = SquareSet.backrank(color);
    const king = board.kingOf(color);
    if (king === undefined || !backrank.has(king)) continue;
    for (const rook of rights.intersect(backrank).intersect(board.pieces(color, 'rook'))) {
      if (relativeCastling(king, rook)) usable = usable.with(rook);
    }
  }
  return usable;
};

export const rightsAfterMove = (chess: Chess, rights: SquareSet, move: NormalMove): SquareSet => {
  const kingMoved = chess.board.king.has(move.from);
  const remaining = kingMoved ? rights.diff(SquareSet.backrank(chess.turn)) : rights;
  return remaining.without(move.from).without(move.to);
};

export const legalCastlingMoves = (chess: Chess, rights: SquareSet): CastlingMove[] => {
  const king = chess.board.kingOf(chess.turn);
  if (king === undefined) return [];

  const isLegal = ({ kingTo, rookFrom, rookTo }: CastlingMove): boolean => {
    if (between(king, rookFrom).intersects(chess.board.occupied)) return false;
    // The rook leaves its square, so an attacker behind it on the back rank can reach the king.
    const occupied = chess.board.occupied.without(king).without(rookFrom);
    return [king, rookTo, kingTo].every(square =>
      chess.kingAttackers(square, opposite(chess.turn), occupied).isEmpty(),
    );
  };

  return [...rights.intersect(SquareSet.backrank(chess.turn))]
    .map(rook => relativeCastling(king, rook))
    .filter(castling => castling !== undefined)
    .filter(isLegal);
};

/** Mutates `chess`, like chessops' own `play`. */
export const playCastling = (chess: Chess, castling: CastlingMove): void => {
  const color = chess.turn;
  chess.board.take(castling.kingFrom);
  chess.board.take(castling.rookFrom);
  chess.board.set(castling.kingTo, { role: 'king', color });
  chess.board.set(castling.rookTo, { role: 'rook', color });
  chess.epSquare = undefined;
  chess.halfmoves += 1;
  if (color === 'black') chess.fullmoves += 1;
  chess.turn = opposite(color);
};

/** Shredder-FEN castling field, for example `HAha`. */
export const formatCastlingRights = (rights: SquareSet): string => {
  const files = (color: 'white' | 'black'): string =>
    [...rights.intersect(SquareSet.backrank(color)).reversed()]
      .map(rook => FILE_NAMES[squareFile(rook)])
      .join('');
  return files('white').toUpperCase() + files('black') || '-';
};
