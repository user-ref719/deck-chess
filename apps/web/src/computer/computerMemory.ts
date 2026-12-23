import { type Color, type PlayerNumber, SERIES_LENGTHS, type SeriesLength } from 'rules';
import type { HistoryEntry } from 'server/protocol';
import { END_REASONS } from '../gameText.ts';
import type { SetupStorage } from '../setupLibrary.ts';
import { TextStore } from '../textStore.ts';
import type { SavedMatch } from './computerPlay.ts';
import { LEVELS, readLevel, type StoredLevel } from './levels.ts';

export const MATCH_KEY = 'deck-chess.computerMatch';

type Fields<T> = Partial<Record<keyof T, unknown>>;

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;
const isPlayer = (value: unknown): value is PlayerNumber => value === 0 || value === 1;
const isColor = (value: unknown): value is Color => value === 'white' || value === 'black';
const isReason = (value: unknown): boolean => typeof value === 'string' && value in END_REASONS;
const isPairOfTexts = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 2 && value.every(item => typeof item === 'string');

const isFinishedGame = (value: unknown): value is HistoryEntry => {
  if (!isObject(value)) return false;
  const { setups, white, winner, reason, pgn }: Fields<HistoryEntry> = value;
  const isWinner = winner === null || isPlayer(winner);
  return isPairOfTexts(setups) && isPlayer(white) && isWinner && isReason(reason) && typeof pgn === 'string';
};

const isOutcome = (value: unknown): boolean => {
  if (value === undefined) return true;
  if (!isObject(value)) return false;
  const { reason, winner }: { reason?: unknown; winner?: unknown } = value;
  return isReason(reason) && (winner === undefined || isColor(winner));
};

const isGame = (value: unknown): value is SavedMatch['game'] => {
  if (value === undefined) return true;
  if (!isObject(value)) return false;
  const { setups, white, moves, outcome }: Fields<NonNullable<SavedMatch['game']>> = value;
  return isPairOfTexts(setups) && isPlayer(white) && Array.isArray(moves) && isOutcome(outcome);
};

/** Checks only the form. Whether the rules allow the match turns out when it is played again. */
const isMatchOfSomeLevel = (value: unknown): value is Omit<SavedMatch, 'level'> => {
  if (!isObject(value)) return false;
  const { seriesLength, playerName, color, games, leftBy, game }: Fields<SavedMatch> = value;
  return (
    (seriesLength === null || SERIES_LENGTHS.includes(seriesLength as SeriesLength)) &&
    typeof playerName === 'string' &&
    (color === undefined || isColor(color)) &&
    Array.isArray(games) &&
    games.every(isFinishedGame) &&
    (leftBy === undefined || isPlayer(leftBy)) &&
    isGame(game)
  );
};

/** The match against the computer that this browser goes on with. */
export class ComputerMemory {
  readonly #store: TextStore;

  constructor(storage: SetupStorage | undefined) {
    this.#store = new TextStore(storage);
  }

  /** Read anew every time, because another tab may have changed it. */
  get match(): SavedMatch | undefined {
    try {
      const stored: unknown = JSON.parse(this.#store.read(MATCH_KEY) ?? 'null');
      if (!isMatchOfSomeLevel(stored)) return undefined;
      const { levelCount, ...match }: Omit<SavedMatch, 'level'> & StoredLevel = stored;
      const level = readLevel({ level: match.level, levelCount });
      return level && { ...match, level };
    } catch {
      return undefined;
    }
  }

  set match(match: SavedMatch | undefined) {
    this.#store.write(MATCH_KEY, JSON.stringify(match ? { ...match, levelCount: LEVELS.length } : null));
  }
}
