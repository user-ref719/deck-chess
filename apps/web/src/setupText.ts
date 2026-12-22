import { hasSameColoredBishops, isKingBetweenRooks, isValidSetupCode } from 'rules';

export const INVALID_CODE_MESSAGE =
  'This is not a setup code. A code has 8 letters: one K, one Q, two R, two B and two N, for example RNBQKBNR.';

/** The setup code in a pasted text, or undefined. Spaces and small letters do not matter. */
export const readSetupCode = (text: string): string | undefined => {
  const code = text.replace(/\s/g, '').toUpperCase();
  return isValidSetupCode(code) ? code : undefined;
};

/** Neutral remarks about a finished setup that differs from what players are used to. */
export const setupNotes = (code: string): string[] => {
  if (!isValidSetupCode(code)) return [];
  const notes: string[] = [];
  if (hasSameColoredBishops(code)) notes.push('Both bishops stand on squares of the same colour.');
  if (!isKingBetweenRooks(code)) notes.push('The king does not stand between the rooks.');
  return notes;
};
