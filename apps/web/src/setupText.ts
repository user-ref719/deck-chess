import { hasSameColoredBishops, isKingBetweenRooks, isValidSetupCode } from 'rules';
import { MAX_NAME_LENGTH } from './setupLibrary.ts';

export const INVALID_CODE_MESSAGE =
  'This is not a setup code. A code has 8 letters: one K, one Q, two R, two B and two N, for example RNBQKBNR.';

export const KING_BARRED_MESSAGE = 'In this setup the king stands on a file on which it has already started in this series.';

/** The setup code in a pasted text, or undefined. Spaces and small letters do not matter. */
export const readSetupCode = (text: string): string | undefined => {
  const code = text.replace(/\s/g, '').toUpperCase();
  return isValidSetupCode(code) ? code : undefined;
};

/** Under which name a setup from an earlier game is saved. */
export const playedSetupName = (playerName: string, gameNumber: number): string => {
  const suffix = `, game ${gameNumber}`;
  return playerName.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
};

/** Neutral remarks about a finished setup that differs from what players are used to. */
export const setupNotes = (code: string): string[] => {
  if (!isValidSetupCode(code)) return [];
  const notes: string[] = [];
  if (hasSameColoredBishops(code)) notes.push('Both bishops stand on squares of the same colour.');
  if (!isKingBetweenRooks(code)) notes.push('The king does not stand between the rooks.');
  return notes;
};
