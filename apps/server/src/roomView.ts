import type { Color } from 'rules';
import type { Match, MatchEnd } from './match.ts';
import { matchPgn, resultOf } from './pgn.ts';
import type { GameResult, GameStart, PlayerState } from './protocol.ts';
import type { Seat } from './seat.ts';

/** What the players of a room get to see. Setups appear here only once there is a match, after the reveal. */

export const byColor = <T>(seats: readonly Seat[], read: (seat: Seat) => T): Record<Color, T> => {
  const seatOf = (color: Color): Seat => {
    const seat = seats.find(candidate => candidate.color === color);
    if (!seat) throw new Error(`Nobody plays ${color}`);
    return seat;
  };
  return { white: read(seatOf('white')), black: read(seatOf('black')) };
};

/** Must never tell more about a setup than whether it has been submitted. */
export const playerState = (seat: Seat, winClaimInMs: number | null): PlayerState => ({
  name: seat.name,
  connected: seat.client !== undefined,
  ready: seat.setup !== undefined,
  winClaimInMs,
});

export const gameStart = (seat: Seat, seats: readonly Seat[], match: Match, now: number): GameStart => {
  if (!seat.color) throw new Error('The player has no colour');
  return {
    you: seat.color,
    names: byColor(seats, ({ name }) => name),
    setups: match.setups,
    startFen: match.startFen,
    clocks: match.clock.reading(now),
  };
};

export const gameResult = (
  end: MatchEnd,
  seats: readonly Seat[],
  match: Match,
  now: number,
  date: Date,
): GameResult => ({
  result: resultOf(end),
  reason: end.reason,
  pgn: matchPgn(match, end, byColor(seats, ({ name }) => name), date),
  clocks: match.clock.reading(now),
});
