import type { Color } from 'chessops/types';
import { CLASSICAL_SETUP, kingFile, mirroredSetup } from './setupCode.ts';

/**
 * Everything that follows from the games two players have already finished (Section 3 of DESIGN.md).
 * A `SeriesLength` of null stands for free play.
 */

export const SERIES_LENGTHS = [4, 6, 8] as const;
export type SeriesLength = (typeof SERIES_LENGTHS)[number];

/** Players keep their number, whichever colour they have. */
export type PlayerNumber = 0 | 1;

export interface PlayedGame {
  /** In the order of the player numbers. */
  setups: readonly [string, string];
  white: PlayerNumber;
  winner: PlayerNumber | null;
}

export interface SeriesEnd {
  /** Null if the series is drawn. */
  winner: PlayerNumber | null;
  reason: 'score' | 'left';
}

type Games = readonly PlayedGame[];

export const otherPlayer = (player: PlayerNumber): PlayerNumber => (player === 0 ? 1 : 0);

export const colorOf = (player: PlayerNumber, white: PlayerNumber): Color => (player === white ? 'white' : 'black');

export const playerOf = (color: Color, white: PlayerNumber): PlayerNumber =>
  color === 'white' ? white : otherPlayer(white);

/** Undefined before the first game, whose colours are drawn. */
export const nextWhite = (games: Games): PlayerNumber | undefined => {
  const last = games.at(-1);
  return last && otherPlayer(last.white);
};

export const scoreOf = (games: Games): [number, number] => {
  const pointsOf = (player: PlayerNumber): number =>
    games.reduce((sum, { winner }) => sum + (winner === null ? 0.5 : winner === player ? 1 : 0), 0);
  return [pointsOf(0), pointsOf(1)];
};

/** The files on which this player's king has already started, from the a-file to the h-file. */
export const usedKingFiles = (games: Games, player: PlayerNumber): number[] =>
  [...new Set(games.map(({ setups }) => kingFile(setups[player])))].sort();

/** The king rule: within a series, a player's king may not start twice on the same file. */
export const barredKingFiles = (
  games: Games,
  seriesLength: SeriesLength | null,
  player: PlayerNumber,
): number[] => (seriesLength === null ? [] : usedKingFiles(games, player));

/** Undefined in free play and as long as the series goes on. */
export const seriesEnd = (
  games: Games,
  seriesLength: SeriesLength | null,
  leftBy?: PlayerNumber,
): SeriesEnd | undefined => {
  if (seriesLength === null) return undefined;
  if (leftBy !== undefined) return { winner: otherPlayer(leftBy), reason: 'left' };
  const [first, second] = scoreOf(games);
  const gamesLeft = seriesLength - games.length;
  if (gamesLeft > 0 && Math.abs(first - second) <= gamesLeft) return undefined;
  return { winner: first === second ? null : first > second ? 0 : 1, reason: 'score' };
};

export interface TimeoutSetup {
  kind: 'default' | 'classical' | 'previous' | 'mirrored';
  code: string;
}

/** The setup of a player who does not submit one in time; undefined stands for a random one. */
export const setupAtTimeout = (
  games: Games,
  seriesLength: SeriesLength | null,
  player: PlayerNumber,
  defaultSetup: string | undefined,
): TimeoutSetup | undefined => {
  const own: TimeoutSetup | undefined = defaultSetup === undefined ? undefined : { kind: 'default', code: defaultSetup };
  const previous = games.at(-1)?.setups[player];
  if (previous === undefined) return own ?? { kind: 'classical', code: CLASSICAL_SETUP };
  if (seriesLength === null) return { kind: 'previous', code: previous };
  const barred = barredKingFiles(games, seriesLength, player);
  const mirrored: TimeoutSetup = { kind: 'mirrored', code: mirroredSetup(previous) };
  return [own, mirrored].find(setup => setup && !barred.includes(kingFile(setup.code)));
};
