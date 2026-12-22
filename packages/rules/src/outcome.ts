import type { Color } from 'chessops/types';
import type { GameEnd } from './game.ts';

export type EndReason = GameEnd['reason'] | 'resignation' | 'abandonment' | 'timeout' | 'agreement';

/** How a game ended, whether on the board or in another way. */
export interface Outcome {
  reason: EndReason;
  winner: Color | undefined;
}

export type Result = '1-0' | '0-1' | '1/2-1/2';

export const resultOf = ({ winner }: Pick<Outcome, 'winner'>): Result => {
  if (!winner) return '1/2-1/2';
  return winner === 'white' ? '1-0' : '0-1';
};
