import { type Color, colorOf, gamePgn, type Outcome, type PlayerNumber, playerOf, resultOf, type SeriesLength } from 'rules';
import type { Contest } from './contest.ts';
import type { Match } from './match.ts';
import type { GameResult, GameStart, HistoryEntry, Phase, PlayerState, RoomOptions, RoomState } from './protocol.ts';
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

/** Must never tell more about a setup than that it has been submitted. */
export const playerState = (seat: Seat, phase: Phase, winClaimInMs: number | null): PlayerState => ({
  name: seat.name,
  connected: seat.client !== undefined,
  ready: phase === 'finished' ? seat.wantsNextGame : seat.setup !== undefined,
  winClaimInMs,
});

type Progress = Pick<RoomState, 'phase' | 'players' | 'setupEndsInMs' | 'nextGameInMs' | 'rematchOfferedBy'>;

export const roomState = (seat: Seat, options: RoomOptions, contest: Contest, progress: Progress): RoomState => {
  const gamesPlayed = contest.games.length;
  return {
    ...options,
    ...progress,
    you: seat.number,
    gameNumber: progress.phase === 'finished' ? Math.max(1, gamesPlayed) : gamesPlayed + 1,
    seriesEnd: contest.end ?? null,
  };
};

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

export interface GameContext {
  gameNumber: number;
  seriesLength: SeriesLength | null;
  date: Date;
}

export const historyEntry = (
  outcome: Outcome,
  seats: readonly Seat[],
  match: Match,
  context: GameContext,
): HistoryEntry => {
  const white = byColor(seats, ({ number }) => number).white;
  const setupOf = (player: PlayerNumber): string => match.setups[colorOf(player, white)];
  const { startFen, sans, timeControl } = match;
  return {
    setups: [setupOf(0), setupOf(1)],
    white,
    winner: outcome.winner ? playerOf(outcome.winner, white) : null,
    reason: outcome.reason,
    pgn: gamePgn({ names: byColor(seats, ({ name }) => name), startFen, sans, outcome, timeControl, ...context }),
  };
};

export const gameResult = (outcome: Outcome, pgn: string, match: Match, now: number): GameResult => ({
  result: resultOf(outcome),
  reason: outcome.reason,
  pgn,
  clocks: match.clock.reading(now),
});
