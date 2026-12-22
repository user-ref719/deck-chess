import type { Config } from '@lichess-org/chessground/config';
import type { DrawShape } from '@lichess-org/chessground/draw';
import { type Color, makeSquare, type NormalMove, type Position } from 'rules';
import { boardDests, type BoardKey, shownSquares } from './boardMoves.ts';
import type { GameSnapshot } from './gameRecord.ts';

type Hints = Pick<Config, 'drawable' | 'highlight'>;

/** `player` is the only colour whose pieces can be moved here; without it both take turns on this board. */
export const positionConfig = (
  game: GameSnapshot,
  moves: readonly NormalMove[],
  player: Color | undefined,
): Config => ({
  fen: game.position.toFen(),
  turnColor: game.position.turn,
  check: game.position.isCheck(),
  // An empty list, because Chessground's type does not allow undefined; both mean "no last move".
  lastMove: game.lastMove ?? [],
  movable: { color: player ?? game.position.turn, dests: boardDests(game.position, moves) },
});

const hints = (shapes: DrawShape[], squareClasses = new Map<BoardKey, string>()): Hints => ({
  drawable: { autoShapes: shapes },
  highlight: { custom: squareClasses },
});

/** Shows king and rook faintly on the squares where castling with the selected king puts them. */
export const castlingHints = (position: Position, selected: BoardKey | undefined): Hints => {
  const color = position.turn;
  const castlings = position.castlingMoves().filter(({ kingFrom }) => makeSquare(kingFrom) === selected);
  const landings = castlings.flatMap(({ kingTo, rookTo }) => [
    { orig: makeSquare(kingTo), piece: { role: 'king', color } } as const,
    { orig: makeSquare(rookTo), piece: { role: 'rook', color } } as const,
  ]);
  return hints(landings, new Map(landings.map(({ orig, piece }) => [orig, `castling-${piece.role}`])));
};

/**
 * Marks every piece that has a claiming move. Arrows show the moves of one piece only, the selected
 * one or the only one there is: with several pieces they would cover the whole board.
 */
export const claimHints = (
  position: Position,
  moves: readonly NormalMove[],
  selected: BoardKey | undefined,
): Hints => {
  const shown = moves.map(move => shownSquares(position, move));
  const origins = [...new Set(shown.map(([from]) => from))];
  const piece = selected ?? (origins.length === 1 ? origins[0] : undefined);
  return hints(
    shown.filter(([from]) => from === piece).map(([orig, dest]) => ({ orig, dest, brush: 'blue' })),
    new Map(origins.map(from => [from, 'claim-origin'])),
  );
};
