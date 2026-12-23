import { type Color, type NormalMove, parseUciMove, Position } from 'rules';

/** What the address of an analysis board says (Section 4.4 of DESIGN.md). */
export interface BoardAddress {
  startFen: string;
  /** In UCI notation. */
  moves: readonly string[];
  /** The number of moves that lead to the position on the board. */
  shown: number;
  side: Color;
}

/** With this in its address the page opens the analysis board. */
export const ANALYSIS_PARAMETER = 'analysis';

/** Only signs that need no escaping, so that the link stays readable. */
export const boardQuery = ({ startFen, moves, shown, side }: BoardAddress): string => {
  const parts = [`${ANALYSIS_PARAMETER}=${startFen.replaceAll(' ', '_')}`];
  if (moves.length > 0) parts.push(`moves=${moves.join('.')}`);
  if (shown < moves.length) parts.push(`at=${shown}`);
  if (side === 'black') parts.push('side=black');
  return `?${parts.join('&')}`;
};

export interface LinkedBoard {
  start: Position;
  moves: readonly NormalMove[];
  shown: number;
  side: Color;
}

const legalMoves = (start: Position, texts: readonly string[]): NormalMove[] => {
  let position = start;
  return texts.map(text => {
    const move = parseUciMove(text);
    if (!move) throw new Error(`Not a move: ${text}`);
    position = position.play(move);
    return move;
  });
};

/** Undefined if somebody has damaged the link. */
export const readBoardQuery = (query: string): LinkedBoard | undefined => {
  const parameters = new URLSearchParams(query);
  try {
    const start = Position.fromFen((parameters.get(ANALYSIS_PARAMETER) ?? '').replaceAll('_', ' '));
    const moves = legalMoves(start, parameters.get('moves')?.split('.') ?? []);
    const shown = Number(parameters.get('at') ?? moves.length);
    if (!Number.isInteger(shown)) return undefined;
    return { start, moves, shown, side: parameters.get('side') === 'black' ? 'black' : 'white' };
  } catch {
    return undefined;
  }
};
