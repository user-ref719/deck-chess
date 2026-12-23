import { type NormalMove, parseUciMove, type Position } from 'rules';
import { moveNumber } from './variations.ts';

/** One of the engine's continuations as the player reads it. */
export interface ReadableLine {
  /** Can be played on the board. */
  move: NormalMove;
  /** The same move with its number. */
  first: string;
  rest: string;
}

/** Nobody reads further, and there is no room for it. */
const MAX_MOVES = 12;

export const readableLine = (position: Position, moves: readonly string[]): ReadableLine | undefined => {
  const texts: string[] = [];
  let at = position;
  for (const uci of moves.slice(0, MAX_MOVES)) {
    const move = parseUciMove(uci);
    if (!move || !at.isLegal(move)) break;
    const number = texts.length === 0 || at.turn === 'white' ? `${moveNumber(at)} ` : '';
    texts.push(number + at.toSan(move));
    at = at.play(move);
  }
  const [first] = texts;
  const move = parseUciMove(moves[0] ?? '');
  return first !== undefined && move ? { move, first, rest: texts.slice(1).join(' ') } : undefined;
};
