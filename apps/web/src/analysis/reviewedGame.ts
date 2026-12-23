import { type Color, makeUci, type NormalMove, parseUciMove, type Position, readPgn } from 'rules';
import type { Evaluation } from './evaluation.ts';
import { winningChances } from './score.ts';

/** A finished game in the form in which the engine looks at it. */
export interface ReviewedGame {
  startFen: string;
  /** First the start, then one position after each move. */
  positions: readonly Position[];
  /** In UCI notation. */
  moves: readonly string[];
}

/** Undefined for a PGN that the rules engine cannot read; the PGNs of this site never are. */
export const reviewedGame = (pgn: string): ReviewedGame | undefined => {
  const reading = readPgn(pgn);
  if ('problem' in reading) return undefined;
  const positions = [reading.start];
  let position = reading.start;
  for (const move of reading.moves) {
    position = position.play(move);
    positions.push(position);
  }
  return { startFen: reading.start.toFen(), positions, moves: reading.moves.map(makeUci) };
};

/** One entry for each position; undefined as long as the engine has not looked at it. */
export type Evaluations = readonly (Evaluation | undefined)[];

export type Judgement = 'mistake' | 'blunder';

export const JUDGEMENT_SIGNS: Record<Judgement, string> = { mistake: '?', blunder: '??' };

/** How much of the winning chances, which go from -1 to 1, a move gives away. */
const MISTAKE_FROM = 0.2;
const BLUNDER_FROM = 0.3;

const judge = (before: Evaluation, after: Evaluation, player: Color, move: string): Judgement | undefined => {
  if (before.lines[0]?.moves[0] === move) return undefined;
  const lost = winningChances(before.score) - winningChances(after.score);
  const loss = player === 'white' ? lost : -lost;
  if (loss >= BLUNDER_FROM) return 'blunder';
  return loss >= MISTAKE_FROM ? 'mistake' : undefined;
};

/** For each position, what to say about the move that led to it. */
export const judgements = ({ positions, moves }: ReviewedGame, evaluations: Evaluations): (Judgement | undefined)[] =>
  positions.map((_, index) => {
    const [before, after] = [evaluations[index - 1], evaluations[index]];
    const [previous, move] = [positions[index - 1], moves[index - 1]];
    return before && after && previous && move ? judge(before, after, previous.turn, move) : undefined;
  });

export const bestMove = (evaluation: Evaluation | undefined): NormalMove | undefined => {
  const uci = evaluation?.lines[0]?.moves[0];
  return uci === undefined ? undefined : parseUciMove(uci);
};

/** The engine's best move in the notation of the move list. */
export const bestSan = (position: Position | undefined, evaluation: Evaluation | undefined): string | undefined => {
  const move = bestMove(evaluation);
  return position && move && position.isLegal(move) ? position.toSan(move) : undefined;
};
