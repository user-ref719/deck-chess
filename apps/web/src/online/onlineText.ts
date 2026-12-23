import { type Color, type Outcome, type PlayedGame, type PlayerNumber, type SeriesLength, setupAtTimeout, type TimeoutSetup } from 'rules';
import type { Clocks, GameResult, SetupMinutes, TimeControl } from 'server/protocol';
import type { LinkStatus } from './connection.ts';
import type { Problem } from './onlineRoom.ts';

export const LINK_TEXTS: Record<LinkStatus, string> = {
  connecting: 'Connecting to the server…',
  waking: 'The server is waking up. This takes about a minute; the page then continues by itself.',
  unreachable:
    'The server still does not answer. Please check your internet connection. This page keeps trying by itself.',
  connected: 'Entering the room…',
  lost: 'Connection lost. Reconnecting…',
};

const PROBLEM_TEXTS: Partial<Record<Problem['code'], string>> = {
  roomNotFound:
    'This room no longer exists. Rooms are lost when the server restarts, and unused rooms are closed after a while. Please create a new room.',
  roomClosed: 'This room was closed, because the server restarted or because the last game ended long ago.',
  wrongPlayerToken: 'The server does not recognise your seat in this room. Please create a new room.',
  roomFull:
    'This room already has two players. If you are one of them, open the link in the browser in which you joined.',
  replaced: 'This room is open in another tab or window of this browser.',
};

export const problemText = ({ code, message }: Problem): string =>
  PROBLEM_TEXTS[code] ?? message ?? 'Something went wrong.';

export const timeControlText = ({ initialSeconds, incrementSeconds }: TimeControl): string =>
  `${initialSeconds / 60} + ${incrementSeconds}`;

export const minutesText = (minutes: SetupMinutes): string => (minutes === 1 ? '1 minute' : `${minutes} minutes`);

const TIMEOUT_TEXTS: Record<Exclude<TimeoutSetup['kind'], 'default'>, string> = {
  classical: 'the classical setup',
  previous: 'your previous setup',
  mirrored: 'the mirror image of your previous setup',
};

/** Which setup the server plays for a player who does not submit one in time. */
export const timeoutText = (
  games: readonly PlayedGame[],
  seriesLength: SeriesLength | null,
  player: PlayerNumber,
  defaultSetup: { name: string; code: string } | undefined,
): string => {
  const setup = setupAtTimeout(games, seriesLength, player, defaultSetup?.code);
  if (!setup) return 'a random setup that the king rule allows';
  return setup.kind === 'default' ? `your default setup “${defaultSetup?.name}”` : TIMEOUT_TEXTS[setup.kind];
};

const pad = (number: number): string => String(number).padStart(2, '0');

/** Full seconds are rounded up, so that a countdown shows 0:00 only when it is over. */
export const countdownText = (ms: number): string => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
};

/** From here on a player's time counts as short. */
export const LOW_TIME_MS = 20_000;

/** As on a chess clock: rounded down, with tenths of a second when time is short. */
export const clockText = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds % 60)}`;
  const text = `${minutes}:${pad(seconds % 60)}`;
  return ms < 10_000 ? `${text}.${Math.floor(ms / 100) % 10}` : text;
};

/** What is left of `ms` that were read at `readAt`. */
export const timeLeft = (ms: number, readAt: number, now: number): number =>
  Math.max(0, ms - Math.max(0, now - readAt));

/** A player's remaining time: it runs for one player only, and not before the look time is over. */
export const clockNow = (clocks: Clocks, readAt: number, color: Color, now: number): number => {
  const ms = color === 'white' ? clocks.whiteMs : clocks.blackMs;
  return clocks.running === color ? timeLeft(ms, readAt + clocks.startsInMs, now) : ms;
};

export const outcomeOf = ({ result, reason }: GameResult): Outcome => ({
  reason,
  winner: result === '1/2-1/2' ? undefined : result === '1-0' ? 'white' : 'black',
});
