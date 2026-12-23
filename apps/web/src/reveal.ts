import type { Color, Position } from 'rules';

/** The moment in which both setups are turned over (Section 7 of VISUAL_DESIGN.md). */

const CARD_MS = 320;
const NEXT_CARD_MS = 90;
export const REVEAL_MS = CARD_MS + 7 * NEXT_CARD_MS;

/** Whoever comes later, for example after a reload, has missed it. */
export const isBeingRevealed = (revealedAt: number | undefined, now: number): boolean =>
  revealedAt !== undefined && now - revealedAt < REVEAL_MS;

export interface HiddenRow {
  side: 'top' | 'bottom';
  /** From left to right as seen on the screen; capital letters are white pieces. */
  pieces: readonly string[];
}

/** The back ranks that somebody at this screen has not seen yet: the opponent's or, if two people share it, both. */
export const hiddenRows = (start: Position, orientation: Color, player: Color | undefined): readonly HiddenRow[] => {
  const ranks = (start.toFen().split(' ')[0] ?? '').split('/').map(rank => [...rank]);
  // The same half turn as on the board: the ranks and the files change places.
  const seen = orientation === 'white' ? ranks : ranks.toReversed().map(rank => rank.toReversed());
  const top: HiddenRow = { side: 'top', pieces: seen[0] ?? [] };
  return player ? [top] : [top, { side: 'bottom', pieces: seen[7] ?? [] }];
};
