import {
  barredKingFiles,
  type Color,
  colorOf,
  kingFile,
  nextWhite,
  otherPlayer,
  type PlayedGame,
  type PlayerNumber,
  type SeriesLength,
} from 'rules';
import { EMPTY_DRAFT, keepPieces, type SetupDraft } from './setupDraft.ts';

export interface PastSetup {
  gameNumber: number;
  code: string;
}

/** What the earlier games mean for a player who builds the next setup. */
export interface SetupContext {
  /** Undefined before the first game, whose colours are drawn at the reveal. */
  color: Color | undefined;
  /** What is on the board at the beginning. */
  firstDraft: SetupDraft;
  /** The files on which the king may not start, for the player and for the opponent. */
  barredFiles: readonly number[];
  opponentBarredFiles: readonly number[];
  /** The latest setup comes first. */
  ownSetups: readonly PastSetup[];
  opponentSetups: readonly PastSetup[];
}

const pastSetups = (games: readonly PlayedGame[], player: PlayerNumber): PastSetup[] =>
  games.map(({ setups }, index) => ({ gameNumber: index + 1, code: setups[player] })).reverse();

/** A series puts the king back into the pocket, because its file is used up. */
const firstDraft = (previous: string | undefined, seriesLength: SeriesLength | null): SetupDraft => {
  if (previous === undefined) return EMPTY_DRAFT;
  return seriesLength === null ? previous : keepPieces(previous, file => file !== kingFile(previous));
};

export const setupContext = (
  games: readonly PlayedGame[],
  seriesLength: SeriesLength | null,
  player: PlayerNumber,
): SetupContext => {
  const opponent = otherPlayer(player);
  const white = nextWhite(games);
  return {
    color: white === undefined ? undefined : colorOf(player, white),
    firstDraft: firstDraft(games.at(-1)?.setups[player], seriesLength),
    barredFiles: barredKingFiles(games, seriesLength, player),
    opponentBarredFiles: barredKingFiles(games, seriesLength, opponent),
    ownSetups: pastSetups(games, player),
    opponentSetups: pastSetups(games, opponent),
  };
};
