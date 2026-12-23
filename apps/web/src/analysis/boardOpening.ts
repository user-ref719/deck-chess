import { type NormalMove, Position, readPgn } from 'rules';
import { INVALID_CODE_MESSAGE, readSetupCode } from '../setupText.ts';

/** What the analysis board starts with, or why it cannot. */
export type Opening = { start: Position; moves: readonly NormalMove[] } | { problem: string };

export const openSetups = (whiteText: string, blackText: string): Opening => {
  const [white, black] = [readSetupCode(whiteText), readSetupCode(blackText)];
  if (!white) return { problem: `White’s setup: ${INVALID_CODE_MESSAGE}` };
  if (!black) return { problem: `Black’s setup: ${INVALID_CODE_MESSAGE}` };
  return { start: Position.fromSetups(white, black), moves: [] };
};

/** Eight ranks, separated by strokes, as no PGN begins. */
const FEN_START = /^([pnbrqk1-8]+\/){7}[pnbrqk1-8]+(\s|$)/i;

const openFen = (fen: string): Opening => {
  try {
    return { start: Position.fromFen(fen), moves: [] };
  } catch {
    return { problem: 'This position is not possible in a game, so it cannot be analysed.' };
  }
};

export const openText = (text: string): Opening => {
  const trimmed = text.trim();
  if (FEN_START.test(trimmed)) return openFen(trimmed.replace(/\s+/g, ' '));
  const reading = readPgn(trimmed);
  if (!('problem' in reading)) return reading;
  if (reading.problem === 'badStart') return { problem: 'The starting position in this PGN (FEN) is not possible.' };
  if (reading.problem === 'illegalMove') return { problem: `The move “${reading.text}” in this PGN is not possible.` };
  return { problem: 'This is neither a FEN nor a PGN with moves.' };
};
