import type { Config } from '@lichess-org/chessground/config';
import type { Color } from 'rules';
import type { BoardKey } from './boardMoves.ts';
import { pieceAt, type SetupDraft } from './setupDraft.ts';

const FILE_LETTERS = 'abcdefgh';
const ALL_FILES = Array.from(FILE_LETTERS, (_, file) => file);

export const backRankSquare = (color: Color, file: number): BoardKey =>
  `${FILE_LETTERS.charAt(file)}${color === 'white' ? 1 : 8}` as BoardKey;

/** Undefined for squares that are not on the player's back rank. */
export const backRankFile = (color: Color, square: string): number | undefined =>
  ALL_FILES.find(file => backRankSquare(color, file) === square);

/** Shows only the player's own pieces. Every placed piece may go to every other back-rank square. */
export const setupBoardConfig = (draft: SetupDraft, color: Color): Config => {
  const placed = ALL_FILES.filter(file => pieceAt(draft, file));
  const dests = new Map(
    placed.map(from => [
      backRankSquare(color, from),
      ALL_FILES.filter(to => to !== from).map(to => backRankSquare(color, to)),
    ]),
  );
  return {
    fen: color === 'white' ? `8/8/8/8/8/8/PPPPPPPP/${draft}` : `${draft.toLowerCase()}/pppppppp/8/8/8/8/8/8`,
    turnColor: color,
    lastMove: [],
    movable: { color, dests },
  };
};

/** Marks where a piece picked up from the pocket can go, in the same way as Chessground marks moves. */
export const pocketHints = (color: Color, isHolding: boolean): Config => ({
  highlight: {
    custom: new Map(isHolding ? ALL_FILES.map(file => [backRankSquare(color, file), 'move-dest']) : []),
  },
});
