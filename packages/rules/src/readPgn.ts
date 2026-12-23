import { parsePgn } from 'chessops/pgn';
import type { NormalMove } from 'chessops/types';
import { Position } from './position.ts';
import { CLASSICAL_SETUP } from './setupCode.ts';

export type PgnReading =
  | { start: Position; moves: readonly NormalMove[] }
  /** `text` is what could not be read: the FEN or the move, as it stands in the PGN. */
  | { problem: 'noGame' | 'badStart' | 'illegalMove'; text: string };

const startOf = (fen: string | undefined): Position | undefined => {
  if (fen === undefined) return Position.fromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP);
  try {
    return Position.fromFen(fen);
  } catch {
    return undefined;
  }
};

/** Reads the first game of a PGN: its main line, without variations and comments. */
export const readPgn = (pgn: string): PgnReading => {
  const [game] = parsePgn(pgn, () => new Map());
  const fen = game?.headers.get('FEN');
  const sans = [...(game?.moves.mainline() ?? [])].map(({ san }) => san);
  if (fen === undefined && sans.length === 0) return { problem: 'noGame', text: '' };
  const start = startOf(fen);
  if (!start) return { problem: 'badStart', text: fen ?? '' };
  const moves: NormalMove[] = [];
  let position = start;
  for (const san of sans) {
    const move = position.parseSan(san);
    if (!move) return { problem: 'illegalMove', text: san };
    moves.push(move);
    position = position.play(move);
  }
  return { start, moves };
};
