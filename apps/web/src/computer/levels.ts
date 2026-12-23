import type { SearchLimits } from 'engine';

/** How strong the computer plays, from the easiest level to the strongest (Section 8.3 of DESIGN.md). */

export const LEVELS = [1, 2, 3, 4, 5] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_NAMES: Record<Level, string> = { 1: 'Beginner', 2: 'Easy', 3: 'Medium', 4: 'Hard', 5: 'Expert' };

export interface Strength {
  /** How many different moves the engine compares. */
  lineCount: number;
  limits: SearchLimits;
  /** The typical size of the random errors in the scores, in centipawns. */
  inaccuracy: number;
  /** The chance of playing any legal move without looking. */
  carelessness: number;
}

/** Leaves the page some time, because the whole answer must not take longer than 2 seconds. */
const LONGEST_SEARCH_MS = 1500;
const ALL_MOVES = 250;

export const STRENGTHS: Record<Level, Strength> = {
  1: { lineCount: ALL_MOVES, limits: { depth: 1 }, inaccuracy: 130, carelessness: 0.4 },
  2: { lineCount: ALL_MOVES, limits: { depth: 2 }, inaccuracy: 60, carelessness: 0.06 },
  3: { lineCount: 8, limits: { nodes: 2_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 40, carelessness: 0 },
  4: { lineCount: 3, limits: { nodes: 15_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 15, carelessness: 0 },
  5: { lineCount: 1, limits: { moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 0, carelessness: 0 },
};
