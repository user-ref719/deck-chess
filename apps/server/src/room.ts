import { type Color, colorOf, type Outcome } from 'rules';
import { Contest } from './contest.ts';
import type { GameArchive } from './gameArchive.ts';
import { Match } from './match.ts';
import type { GameResult, Phase, RoomOptions, ServerMessage } from './protocol.ts';
import { Rejection } from './rejection.ts';
import { byColor, gameResult, gameStart, historyEntry, playerState, roomState } from './roomView.ts';
import type { Client, Seat } from './seat.ts';
import { Seats } from './seats.ts';
import type { Settings } from './settings.ts';
import type { Time } from './time.ts';

export interface RoomServices {
  time: Time;
  settings: Settings;
  archive: Pick<GameArchive, 'save'>;
  pickColor(): Color;
  inviteLink(roomId: string, options: RoomOptions): string;
  reportError(error: unknown): void;
}

/** Two seats and everything that happens between their players, from the invitation to the last rematch. */
export class Room {
  readonly id: string;
  readonly #options: RoomOptions;
  readonly #services: RoomServices;
  readonly #seats = new Seats();
  readonly #contest: Contest;
  #setupEndsAt: number | undefined;
  #nextGameAt: number | undefined;
  #match: Match | undefined;
  #result: GameResult | undefined;
  #finishedAt = 0;
  #rematchOfferedBy: Seat | undefined;
  #cancelTimer: () => void = () => {};

  constructor(id: string, options: RoomOptions, services: RoomServices) {
    this.id = id;
    this.#options = options;
    this.#services = services;
    this.#contest = new Contest(options.seriesLength);
  }

  get phase(): Phase {
    if (this.#setupEndsAt !== undefined) return 'setup';
    if (this.#match && !this.#match.end) return 'playing';
    // Without a match if somebody left the series while the players were building.
    return this.#match || this.#contest.end ? 'finished' : 'waiting';
  }

  enter(client: Client, name: string, defaultSetup: string | undefined): Seat {
    const seat = this.#seats.add(client, name, defaultSetup);
    const { number, token: playerToken } = seat;
    client.send(
      number === 0
        ? { type: 'room:created', roomId: this.id, inviteLink: this.#services.inviteLink(this.id, this.#options), playerToken }
        : { type: 'room:joined', roomId: this.id, playerToken },
    );
    if (number === 1) this.#startSetupPhase();
    else this.#announceState();
    return seat;
  }

  reconnect(client: Client, token: string): Seat {
    const seat = this.#seats.reconnect(client, token);
    // First, because the setup screen shows the earlier setups from the start.
    client.send(this.#history());
    this.#announceState();
    if (this.#match) {
      const now = this.#now();
      const start = gameStart(seat, this.#seats.all, this.#match, now);
      client.send({ type: 'game:sync', ...start, ...this.#match.progress(now), moves: [...this.#match.moves] });
    }
    if (this.#result) client.send({ type: 'game:end', ...this.#result });
    return seat;
  }

  disconnect(seat: Seat, client: Client): void {
    if (this.#seats.disconnect(seat, client, this.#now())) this.#announceState();
  }

  /** Counts from the next reveal, so it can be changed even while a game is running. */
  changeDefaultSetup(seat: Seat, setup: string | undefined): void {
    seat.defaultSetup = setup;
  }

  submitSetup(seat: Seat, setup: string): void {
    if (this.phase !== 'setup') throw new Rejection('notInSetupPhase');
    if (seat.setup !== undefined) throw new Rejection('setupAlreadySubmitted');
    this.#contest.requireKingRule(seat.number, setup);
    seat.setup = setup;
    if (this.#seats.all.every(({ setup }) => setup !== undefined)) this.#startMatch();
    else this.#announceState();
  }

  move(seat: Seat, uci: string): void {
    this.#act(seat, (match, color, now) => {
      const played = match.play(color, uci, now);
      this.#seats.broadcast(() => ({ type: 'move:ok', ...played, ...match.progress(now) }));
      this.#awaitFlagFall(match);
    });
  }

  offerDraw(seat: Seat): void {
    this.#act(seat, (match, color, now) => {
      if (match.offerDraw(color, now)) this.#seats.broadcast(() => ({ type: 'draw:offered', by: color }));
    });
  }

  acceptDraw(seat: Seat): void {
    this.#act(seat, (match, color, now) => match.acceptDraw(color, now));
  }

  claimDraw(seat: Seat, nextUci: string | undefined): void {
    this.#act(seat, (match, color, now) => match.claimDraw(color, nextUci, now));
  }

  resign(seat: Seat): void {
    this.#act(seat, (match, color, now) => match.resign(color, now));
  }

  claimWin(seat: Seat): void {
    this.#act(seat, (match, color, now) => {
      const isOpponentAway = this.#seats.all.some(other => other !== seat && this.#winClaimInMs(other) === 0);
      match.claimAbandonedWin(color, isOpponentAway, now);
    });
  }

  /** Offering back to an opponent who has already offered accepts the rematch. */
  offerRematch(seat: Seat): void {
    this.#requireNoGameLeft();
    if (this.#rematchOfferedBy && this.#rematchOfferedBy !== seat) return this.#startRematch();
    this.#rematchOfferedBy = seat;
    this.#announceState();
  }

  acceptRematch(seat: Seat): void {
    this.#requireNoGameLeft();
    if (!this.#rematchOfferedBy || this.#rematchOfferedBy === seat) throw new Rejection('noRematchOffer');
    this.#startRematch();
  }

  requestNextGame(seat: Seat): void {
    if (this.#nextGameAt === undefined) throw new Rejection('noNextGame');
    seat.wantsNextGame = true;
    if (this.#seats.all.every(({ wantsNextGame }) => wantsNextGame)) this.#startSetupPhase();
    else this.#announceState();
  }

  /** Loses the whole series and with it a running game. */
  leaveSeries(seat: Seat): void {
    if (this.phase === 'waiting' || !this.#contest.isSeriesRunning) throw new Rejection('seriesNotRunning');
    this.#contest.leave(seat.number);
    if (this.phase === 'playing') {
      return this.#act(seat, (match, color, now) => {
        match.checkFlag(now);
        if (!match.end) match.resign(color, now);
      });
    }
    this.#cancelTimer();
    this.#setupEndsAt = undefined;
    this.#nextGameAt = undefined;
    this.#finishedAt = this.#now();
    this.#announceState();
  }

  /** Rooms with a running game or series never expire: their timers always end them. */
  isExpired(now: number): boolean {
    if (this.phase === 'setup' || this.phase === 'playing' || this.#nextGameAt !== undefined) return false;
    const { emptyRoomMs, finishedRoomMs } = this.#services.settings;
    const { emptySince } = this.#seats;
    if (emptySince !== undefined && now - Math.max(emptySince, this.#finishedAt) >= emptyRoomMs) return true;
    return this.phase === 'finished' && now - this.#finishedAt >= finishedRoomMs;
  }

  close(): void {
    this.#cancelTimer();
    this.#seats.close();
  }

  #now(): number {
    return this.#services.time.now();
  }

  /** A room waits for at most one thing at a time: the end of the setup phase, a flag fall or the next game. */
  #setTimer(delayMs: number, callback: () => void): void {
    this.#cancelTimer();
    this.#cancelTimer = this.#services.time.after(delayMs, callback);
  }

  #requireNoGameLeft(): void {
    if (this.phase !== 'finished') throw new Rejection('gameNotFinished');
    if (this.#contest.isSeriesRunning) throw new Rejection('seriesNotFinished');
  }

  #startRematch(): void {
    if (this.#contest.end) {
      this.#contest.restart();
      this.#seats.broadcast(() => this.#history());
    }
    this.#startSetupPhase();
  }

  #startSetupPhase(): void {
    const setupPhaseMs = this.#options.setupMinutes * this.#services.settings.setupMinuteMs;
    this.#match = undefined;
    this.#result = undefined;
    this.#nextGameAt = undefined;
    this.#rematchOfferedBy = undefined;
    for (const seat of this.#seats.all) {
      seat.setup = undefined;
      seat.wantsNextGame = false;
      seat.color = this.#contest.nextColor(seat.number);
    }
    this.#setupEndsAt = this.#now() + setupPhaseMs;
    this.#setTimer(setupPhaseMs, () => this.#startMatch());
    this.#announceState();
  }

  #startMatch(): void {
    this.#drawMissingColors();
    const contest = this.#contest;
    const setups = byColor(
      this.#seats.all,
      ({ setup, number, defaultSetup }) => setup ?? contest.setupAtTimeout(number, defaultSetup),
    );
    const now = this.#now();
    const match = new Match(setups, this.#options.timeControl, now + this.#services.settings.lookMs);
    this.#match = match;
    this.#setupEndsAt = undefined;
    this.#awaitFlagFall(match);
    this.#announceState();
    this.#seats.broadcast(seat => ({ type: 'game:start', ...gameStart(seat, this.#seats.all, match, now) }));
  }

  #drawMissingColors(): void {
    if (this.#seats.all.every(({ color }) => color)) return;
    const white = this.#services.pickColor() === 'white' ? 0 : 1;
    for (const seat of this.#seats.all) seat.color = colorOf(seat.number, white);
  }

  /** Runs a player's action in the current game and, if it ended the game, tells both players. */
  #act(seat: Seat, action: (match: Match, color: Color, now: number) => void): void {
    const match = this.#match;
    if (!match || match.end || !seat.color) throw new Rejection('gameNotRunning');
    try {
      action(match, seat.color, this.#now());
    } finally {
      // Also after a rejection: the action may have come after the player's flag had fallen.
      if (match.end) this.#finishMatch(match, match.end);
    }
  }

  #awaitFlagFall(match: Match): void {
    const flagFallsAt = match.clock.flagFallsAt;
    if (flagFallsAt === undefined) return;
    this.#setTimer(Math.max(1, Math.ceil(flagFallsAt - this.#now())), () => {
      match.checkFlag(this.#now());
      if (match.end) this.#finishMatch(match, match.end);
      else this.#awaitFlagFall(match);
    });
  }

  #finishMatch(match: Match, outcome: Outcome): void {
    this.#cancelTimer();
    const { archive, time, reportError, settings } = this.#services;
    const { seriesLength, games } = this.#contest;
    const [now, date] = [this.#now(), time.date()];
    const game = historyEntry(outcome, this.#seats.all, match, { gameNumber: games.length + 1, seriesLength, date });
    const result = gameResult(outcome, game.pgn, match, now);
    this.#contest.record(game);
    this.#finishedAt = now;
    this.#result = result;
    if (this.#contest.isSeriesRunning) {
      this.#nextGameAt = now + settings.nextGameMs;
      this.#setTimer(settings.nextGameMs, () => this.#startSetupPhase());
    }
    this.#seats.broadcast(() => ({ type: 'game:end', ...result }));
    this.#seats.broadcast(() => this.#history());
    this.#announceState();
    try {
      archive.save({ finishedAt: date, result: result.result, reason: result.reason, pgn: result.pgn });
    } catch (error) {
      reportError(error);
    }
  }

  #winClaimInMs({ awaySince }: Seat): number | null {
    const match = this.#match;
    if (awaySince === undefined || !match || match.end) return null;
    return this.#msUntil(Math.max(awaySince, match.clock.startsAt) + this.#services.settings.winClaimMs);
  }

  #history(): ServerMessage {
    return { type: 'room:history', games: this.#contest.games };
  }

  #announceState(): void {
    const { phase } = this;
    const progress = {
      phase,
      setupEndsInMs: this.#msUntil(this.#setupEndsAt),
      nextGameInMs: this.#msUntil(this.#nextGameAt),
      rematchOfferedBy: this.#rematchOfferedBy?.number ?? null,
      players: this.#seats.all.map(seat => playerState(seat, phase, this.#winClaimInMs(seat))),
    };
    this.#seats.broadcast(seat => ({ type: 'room:state', ...roomState(seat, this.#options, this.#contest, progress) }));
  }

  #msUntil(moment: number | undefined): number | null {
    return moment === undefined ? null : Math.max(0, Math.ceil(moment - this.#now()));
  }
}
