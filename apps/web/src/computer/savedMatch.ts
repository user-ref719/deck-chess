import { seriesEnd } from 'rules';
import { gameNumberText } from '../seriesText.ts';
import type { ComputerMatchOptions, SavedMatch } from './computerPlay.ts';

/** A match in which nothing has happened yet. */
export const freshMatch = (options: ComputerMatchOptions): SavedMatch => ({
  ...options,
  color: undefined,
  games: [],
  leftBy: undefined,
  game: undefined,
});

/** Whether a game or a series is going on, which a new match would destroy. */
export const isUnfinished = (match: SavedMatch | undefined): boolean => {
  if (!match) return false;
  const { game, games, seriesLength, leftBy } = match;
  const isGameRunning = game !== undefined && !game.outcome;
  return isGameRunning || (seriesLength !== null && !seriesEnd(games, seriesLength, leftBy));
};

/** Which match it is, for somebody who may go on with it. */
export const matchText = (match: SavedMatch): string => {
  const { level, seriesLength, games, game } = match;
  const isOver = game?.outcome !== undefined || (match.leftBy !== undefined && games.length > 0);
  const number = gameNumberText(games.length + (isOver ? 0 : 1), seriesLength);
  return `Your match against the computer: level ${level}, ${number.toLowerCase()}`;
};
