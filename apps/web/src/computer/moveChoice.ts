import { type Color, type NormalMove, parseUciMove, type Position } from 'rules';
import type { Evaluation, Line } from '../analysis/evaluation.ts';
import type { Score } from '../analysis/score.ts';
import type { Strength } from './levels.ts';

/** More than any score without a mate. */
const MATE_VALUE = 100_000;

export interface MoveChoice {
  move: NormalMove;
  /** Whether the computer thinks that it is better after this move. Unknown if it has not looked. */
  isBetter: boolean | undefined;
}

/** In centipawns, from the point of view of `player`. A close mate counts more than a distant one. */
const valueFor = (player: Color, score: Score): number => {
  if ('cp' in score) return player === 'white' ? score.cp : -score.cp;
  const value = MATE_VALUE - score.mate;
  return score.winner === player ? value : -value;
};

/** With errors of this kind (Gumbel's), a move's chance depends only on how much worse it is than the others. */
const randomError = (size: number, random: () => number): number =>
  size === 0 ? 0 : -size * Math.log(-Math.log(random() || Number.MIN_VALUE));

const anyLegalMove = (position: Position, random: () => number): NormalMove => {
  const moves = position.legalMoves();
  const move = moves[Math.floor(random() * moves.length)];
  if (!move) throw new Error('There is no legal move');
  return move;
};

/** What a computer of this strength plays, once the engine has compared the moves. */
export const chooseMove = (
  position: Position,
  evaluation: Evaluation,
  { inaccuracy, carelessness }: Strength,
  random: () => number,
): MoveChoice => {
  const legalLine = ({ moves: [uci = ''], score }: Line) => {
    const move = parseUciMove(uci);
    if (!move || !position.isLegal(move)) return [];
    const value = valueFor(position.turn, score);
    return [{ move, value, impression: value + randomError(inaccuracy, random) }];
  };
  const isCareless = random() < carelessness;
  const [first, ...others] = isCareless ? [] : evaluation.lines.flatMap(legalLine);
  if (!first) return { move: anyLegalMove(position, random), isBetter: undefined };
  const best = others.reduce((leader, line) => (line.impression > leader.impression ? line : leader), first);
  return { move: best.move, isBetter: best.value > 0 };
};
