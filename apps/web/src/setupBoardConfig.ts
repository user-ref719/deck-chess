import type { Config } from '@lichess-org/chessground/config';
import { type Color, FILES } from 'rules';
import type { BoardKey } from './boardMoves.ts';
import { isKingOn, pieceAt, type SetupDraft, swapSquares } from './setupDraft.ts';

const FILE_LETTERS = 'abcdefgh';

export const backRankSquare = (color: Color, file: number): BoardKey =>
  `${FILE_LETTERS.charAt(file)}${color === 'white' ? 1 : 8}` as BoardKey;

/** Undefined for squares that are not on the player's back rank. */
export const backRankFile = (color: Color, square: string): number | undefined =>
  FILES.find(file => backRankSquare(color, file) === square);

/**
 * Shows only the player's own pieces. Every placed piece may go to every other back-rank square, unless
 * that puts the king on a barred file.
 */
export const setupBoardConfig = (draft: SetupDraft, color: Color, barredKingFiles: readonly number[]): Config => {
  const canSwap = (from: number, to: number): boolean =>
    from !== to && !isKingOn(swapSquares(draft, from, to), barredKingFiles);
  const dests = new Map(
    FILES.filter(file => pieceAt(draft, file)).map(from => [
      backRankSquare(color, from),
      FILES.filter(to => canSwap(from, to)).map(to => backRankSquare(color, to)),
    ]),
  );
  return {
    fen: color === 'white' ? `8/8/8/8/8/8/PPPPPPPP/${draft}` : `${draft.toLowerCase()}/pppppppp/8/8/8/8/8/8`,
    orientation: color,
    turnColor: color,
    lastMove: [],
    movable: { color, dests },
  };
};

/**
 * Marks the files that are closed to the king, until it stands on the board, and, in the same way as
 * Chessground marks moves, where the piece `held` from the pocket can go.
 */
export const squareHints = (
  draft: SetupDraft,
  color: Color,
  held: string | undefined,
  barredKingFiles: readonly number[],
): Config => {
  const isKingInHand = !draft.includes('K');
  const classesOf = (file: number): string => {
    const isBarred = isKingInHand && barredKingFiles.includes(file);
    const isOpen = held !== undefined && !(isBarred && held === 'K');
    return [isBarred && 'king-barred', isOpen && 'move-dest'].filter(Boolean).join(' ');
  };
  const marked = FILES.filter(classesOf).map(file => [backRankSquare(color, file), classesOf(file)] as const);
  return { highlight: { custom: new Map(marked) } };
};
