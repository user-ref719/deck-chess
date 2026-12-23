import type { Config } from '@lichess-org/chessground/config';
import type { DrawShape } from '@lichess-org/chessground/draw';
import { read } from '@lichess-org/chessground/fen';
import { type Color, makeSquare, type NormalMove, type Position } from 'rules';
import { boardDests, type BoardKey, shownSquares } from './boardMoves.ts';
import type { Moment } from './gameRecord.ts';

type Hints = Pick<Config, 'drawable' | 'highlight'>;

interface Interaction {
  /** Whether pieces can be picked up at all. */
  isActive: boolean;
  moves: readonly NormalMove[];
  /** The only colour whose pieces can be moved here; without it both take turns on this board. */
  player: Color | undefined;
}

export const positionConfig = (
  { position, lastMove }: Moment,
  { isActive, moves, player }: Interaction,
): Config => ({
  fen: position.toFen(),
  turnColor: position.turn,
  check: position.isCheck(),
  // An empty list, because Chessground's type does not allow undefined; both mean "no last move".
  lastMove: lastMove ?? [],
  movable: { color: player ?? position.turn, dests: boardDests(position, moves) },
  draggable: { enabled: isActive },
  selectable: { enabled: isActive },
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

/** Lets both players find the kings at a glance, as long as nothing has been played. */
export const withKingsMarked = (known: Hints, position: Position): Hints => {
  const kings = [...read(position.toFen())].filter(([, { role }]) => role === 'king');
  const marks = kings.map(([square]) => [square, 'king-start'] as const);
  return { ...known, highlight: { custom: new Map([...marks, ...(known.highlight?.custom ?? [])]) } };
};

/** Adds the arrow of the engine's best move, below whatever is shown already. */
export const withBestMove = (known: Hints, position: Position, move: NormalMove): Hints => {
  const [orig, dest] = shownSquares(position, move);
  return { ...known, drawable: { autoShapes: [{ orig, dest, brush: 'paleGreen' }, ...(known.drawable?.autoShapes ?? [])] } };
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
    shown.filter(([from]) => from === piece).map(([orig, dest]) => ({ orig, dest, brush: 'green' })),
    new Map(origins.map(from => [from, 'claim-origin'])),
  );
};
