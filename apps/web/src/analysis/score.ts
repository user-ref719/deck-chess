import type { Color, Position } from 'rules';

/**
 * How good a position is, always from White's point of view (Section 4.3 of DESIGN.md). With `mate`, the
 * `winner` gives checkmate in that many moves at the latest; 0 means that it is on the board.
 */
export type Score = { cp: number } | { mate: number; winner: Color };

/** Both in tenths of a pawn, because that is what the player sees. */
const tenths = (cp: number): number => Math.round(cp / 10);
const EQUAL_UP_TO = 3;

export const scoreText = (score: Score): string => {
  if ('mate' in score) return score.mate === 0 ? '#' : `#${score.winner === 'white' ? '' : '-'}${score.mate}`;
  const rounded = tenths(score.cp);
  if (rounded === 0) return '0.0';
  return `${rounded > 0 ? '+' : '-'}${(Math.abs(rounded) / 10).toFixed(1)}`;
};

/** What the page says about a starting position. */
export const startText = (score: Score): string =>
  'cp' in score && Math.abs(tenths(score.cp)) <= EQUAL_UP_TO ? 'about equal' : scoreText(score);

/** Lichess counts a mate like this many centipawns, a little more the closer it is. */
const mateAsCentipawns = (moves: number): number => (21 - Math.min(10, moves)) * 100;

/** White's chances between -1 (lost) and 1 (won). */
export const winningChances = (score: Score): number => {
  if ('mate' in score && score.mate === 0) return score.winner === 'white' ? 1 : -1;
  const cp = 'cp' in score ? score.cp : mateAsCentipawns(score.mate) * (score.winner === 'white' ? 1 : -1);
  return 2 / (1 + Math.exp(-0.00368208 * cp)) - 1;
};

/** The score of a position in which the game is over, without any thinking. */
export const endScore = (position: Position): Score | undefined => {
  const end = position.end();
  if (!end) return undefined;
  return end.reason === 'checkmate' ? { mate: 0, winner: end.winner } : { cp: 0 };
};
