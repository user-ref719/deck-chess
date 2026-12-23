import type { SearchLimits } from 'engine';

/** How strong the computer plays, from the easiest level to the strongest (Section 8.3 of DESIGN.md). */

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_NAMES: Record<Level, string> = {
  1: 'Beginner',
  2: 'Easy',
  3: 'Casual',
  4: 'Medium',
  5: 'Advanced',
  6: 'Hard',
  7: 'Very hard',
  8: 'Expert',
};

/** What each of the five levels is called since there are eight. */
const FIVE_LEVELS: ReadonlyMap<unknown, Level> = new Map([[1, 1], [2, 2], [3, 4], [4, 6], [5, 8]]);

/** Stored with every level, because the same number meant another strength when there were five. */
export interface StoredLevel {
  level?: unknown;
  levelCount?: unknown;
}

export const readLevel = ({ level, levelCount }: StoredLevel): Level | undefined =>
  levelCount === undefined ? FIVE_LEVELS.get(level) : LEVELS.find(known => known === level);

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
  3: { lineCount: 12, limits: { nodes: 1_100, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 50, carelessness: 0.02 },
  4: { lineCount: 8, limits: { nodes: 2_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 40, carelessness: 0 },
  5: { lineCount: 4, limits: { nodes: 7_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 32, carelessness: 0.01 },
  6: { lineCount: 3, limits: { nodes: 15_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 15, carelessness: 0 },
  7: { lineCount: 2, limits: { nodes: 40_000, moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 10, carelessness: 0 },
  8: { lineCount: 1, limits: { moveTimeMs: LONGEST_SEARCH_MS }, inaccuracy: 0, carelessness: 0 },
};
