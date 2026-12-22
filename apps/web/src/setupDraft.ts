import { CLASSICAL_SETUP, kingFile } from 'rules';

/**
 * A setup that is still being built: eight characters from the a-file to the h-file, written like a
 * rank in a FEN. A piece is its letter, an empty square is `1`; without empty squares it is a setup code.
 */
export type SetupDraft = string;

const EMPTY_SQUARE = '1';

export const EMPTY_DRAFT: SetupDraft = EMPTY_SQUARE.repeat(CLASSICAL_SETUP.length);

const POCKET_ORDER = 'KQRRBBNN';

export const pieceAt = (draft: SetupDraft, file: number): string | undefined =>
  draft[file] === EMPTY_SQUARE ? undefined : draft[file];

export const isKingOn = (draft: SetupDraft, files: readonly number[]): boolean => files.includes(kingFile(draft));

const withSquare = (draft: SetupDraft, file: number, content: string): SetupDraft =>
  draft.slice(0, file) + content + draft.slice(file + 1);

/** A piece that already stands on the square goes back to the pocket. */
export const placePiece = (draft: SetupDraft, letter: string, file: number): SetupDraft =>
  withSquare(draft, file, letter);

/** The other pieces go back to the pocket. */
export const keepPieces = (draft: SetupDraft, isKept: (file: number) => boolean): SetupDraft =>
  Array.from(draft, (content, file) => (isKept(file) ? content : EMPTY_SQUARE)).join('');

export const swapSquares = (draft: SetupDraft, from: number, to: number): SetupDraft =>
  withSquare(withSquare(draft, from, draft.charAt(to)), to, draft.charAt(from));

/** The fixed places of the eight pieces in the pocket; undefined where the piece is on the board. */
export const pocketSlots = (draft: SetupDraft): (string | undefined)[] => {
  let onBoard = draft;
  return Array.from(POCKET_ORDER, letter => {
    if (!onBoard.includes(letter)) return letter;
    onBoard = onBoard.replace(letter, '');
    return undefined;
  });
};
