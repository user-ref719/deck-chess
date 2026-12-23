import type { Color } from 'rules';
import type { Score } from './score.ts';

/** One way in which the game could go on, the best moves for both sides. */
export interface Line {
  score: Score;
  /** In UCI notation. */
  moves: readonly string[];
}

/** What the engine thinks about a position. */
export interface Evaluation {
  depth: number;
  /** The best one comes first; empty if the game is over. */
  lines: readonly Line[];
  score: Score;
}

interface Info {
  depth: number;
  /** Counted from 1. */
  rank: number;
  line: Line;
}

const numberAfter = (name: string, text: string): number | undefined => {
  const match = new RegExp(` ${name} (-?\\d+)`).exec(text);
  return match ? Number(match[1]) : undefined;
};

const scoreIn = (text: string, turn: Color): Score | undefined => {
  const mate = numberAfter('score mate', text);
  if (mate !== undefined) {
    const other = turn === 'white' ? 'black' : 'white';
    return { mate: Math.abs(mate), winner: mate > 0 ? turn : other };
  }
  const cp = numberAfter('score cp', text);
  return cp === undefined ? undefined : { cp: turn === 'white' ? cp : 0 - cp };
};

/** Reads a line of UCI output. The engine counts from the point of view of the player to move. */
const readInfo = (text: string, turn: Color): Info | undefined => {
  // A bound only says that the score is higher or lower than expected; the real one follows.
  if (!text.startsWith('info ') || /(upper|lower)bound/.test(text)) return undefined;
  const [, moves] = text.split(' pv ');
  const [depth, score] = [numberAfter('depth', text), scoreIn(text, turn)];
  if (moves === undefined || depth === undefined || !score) return undefined;
  return { depth, rank: numberAfter('multipv', text) ?? 1, line: { score, moves: moves.trim().split(/\s+/) } };
};

/** The evaluation after one more line of UCI output, or the same one if the line says nothing new. */
export const withOutput = (known: Evaluation | undefined, text: string, turn: Color): Evaluation | undefined => {
  const info = readInfo(text, turn);
  if (!info) return known;
  const lines = [...(known?.lines ?? [])];
  lines[info.rank - 1] = info.line;
  const [best] = lines;
  if (!best) return known;
  return { depth: info.rank === 1 ? info.depth : (known?.depth ?? info.depth), lines, score: best.score };
};
