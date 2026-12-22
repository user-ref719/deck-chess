import { makeSquare, type NormalMove, type Position, type Square } from 'rules';

export type BoardKey = ReturnType<typeof makeSquare>;

/**
 * The squares on which the moving piece may be dropped to play `move`; the first one is where it
 * ends up. A castling king may be dropped there or onto its rook.
 */
const dropSquares = (position: Position, move: NormalMove): [Square, ...Square[]] => {
  const castling = position
    .castlingMoves()
    .find(({ kingFrom, rookFrom }) => kingFrom === move.from && rookFrom === move.to);
  return castling ? [castling.kingTo, castling.rookFrom] : [move.to];
};

/** The squares a move visibly goes from and to. */
export const shownSquares = (position: Position, move: NormalMove): [BoardKey, BoardKey] => [
  makeSquare(move.from),
  makeSquare(dropSquares(position, move)[0]),
];

/** `moves` in the form Chessground expects: possible drop squares per origin square. */
export const boardDests = (position: Position, moves: readonly NormalMove[]): Map<BoardKey, BoardKey[]> => {
  const dests = new Map<BoardKey, BoardKey[]>();
  for (const move of moves) {
    const from = makeSquare(move.from);
    const known = dests.get(from) ?? [];
    const added = dropSquares(position, move).map(makeSquare).filter(square => !known.includes(square));
    dests.set(from, [...known, ...added]);
  }
  return dests;
};

/** The moves that a drop from `from` onto `to` can mean: several for a promotion, otherwise one. */
export const movesForDrop = (
  position: Position,
  moves: readonly NormalMove[],
  from: BoardKey,
  to: BoardKey,
): NormalMove[] =>
  moves.filter(
    move => makeSquare(move.from) === from && dropSquares(position, move).map(makeSquare).includes(to),
  );
