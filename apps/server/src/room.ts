import { CLASSICAL_SETUP, type Color } from 'rules';
import type { GameArchive } from './gameArchive.ts';
import { Match, opponentOf } from './match.ts';
import type { GameResult, Mode, Phase, PlayerNumber, ServerMessage, TimeControl } from './protocol.ts';
import { randomText } from './randomness.ts';
import { Rejection } from './rejection.ts';
import { byColor, gameResult, gameStart, playerState } from './roomView.ts';
import type { Client, Seat } from './seat.ts';
import type { Settings } from './settings.ts';
import type { Time } from './time.ts';

const TOKEN_LENGTH = 32;

export interface RoomServices {
  time: Time;
  settings: Settings;
  archive: Pick<GameArchive, 'save'>;
  pickColor(): Color;
  inviteLink(roomId: string): string;
  reportError(error: unknown): void;
}

export interface RoomOptions {
  mode: Mode;
  timeControl: TimeControl;
}

/** Two seats and everything that happens between their players, from the invitation to the rematch. */
export class Room {
  readonly id: string;
  readonly #options: RoomOptions;
  readonly #services: RoomServices;
  readonly #seats: Seat[] = [];
  #setupEndsAt: number | undefined;
  #match: Match | undefined;
  #result: GameResult | undefined;
  #finishedAt: number | undefined;
  #emptySince: number | undefined;
  #rematchOfferedBy: Seat | undefined;
  #cancelTimer: () => void = () => {};

  constructor(id: string, options: RoomOptions, services: RoomServices) {
    this.id = id;
    this.#options = options;
    this.#services = services;
  }

  get phase(): Phase {
    if (this.#match) return this.#match.end ? 'finished' : 'playing';
    return this.#setupEndsAt === undefined ? 'waiting' : 'setup';
  }

  enter(client: Client, name: string, defaultSetup: string | undefined): Seat {
    const number = this.#freeSeatNumber();
    const token = randomText(TOKEN_LENGTH);
    const seat: Seat = {
      number, name, token, defaultSetup, client,
      setup: undefined, color: undefined, awaySince: undefined,
    };
    this.#seats.push(seat);
    client.send(
      number === 0
        ? { type: 'room:created', roomId: this.id, inviteLink: this.#services.inviteLink(this.id), playerToken: token }
        : { type: 'room:joined', roomId: this.id, playerToken: token },
    );
    if (number === 1) this.#startSetupPhase();
    else this.#announceState();
    return seat;
  }

  reconnect(client: Client, token: string): Seat {
    const seat = this.#seats.find(candidate => candidate.token === token);
    if (!seat) throw new Rejection('wrongPlayerToken');
    const previousClient = seat.client;
    seat.client = client;
    seat.awaySince = undefined;
    previousClient?.close('replaced');
    this.#announceState();
    if (this.#match) {
      const now = this.#now();
      const start = gameStart(seat, this.#seats, this.#match, now);
      client.send({ type: 'game:sync', ...start, ...this.#match.progress(now), moves: [...this.#match.moves] });
    }
    if (this.#result) client.send({ type: 'game:end', ...this.#result });
    return seat;
  }

  /** Does nothing if the player already came back through another connection. */
  disconnect(seat: Seat, client: Client): void {
    if (seat.client !== client) return;
    seat.client = undefined;
    seat.awaySince = this.#now();
    if (this.#isEmpty()) this.#emptySince = seat.awaySince;
    this.#announceState();
  }

  /** Counts from the next reveal, so it can be changed even while a game is running. */
  changeDefaultSetup(seat: Seat, setup: string | undefined): void {
    seat.defaultSetup = setup;
  }

  submitSetup(seat: Seat, setup: string): void {
    if (this.phase !== 'setup') throw new Rejection('notInSetupPhase');
    if (seat.setup !== undefined) throw new Rejection('setupAlreadySubmitted');
    seat.setup = setup;
    if (this.#seats.every(({ setup }) => setup !== undefined)) this.#startMatch();
    else this.#announceState();
  }

  move(seat: Seat, uci: string): void {
    this.#act(seat, (match, color, now) => {
      const played = match.play(color, uci, now);
      this.#broadcast(() => ({ type: 'move:ok', ...played, ...match.progress(now) }));
      this.#awaitFlagFall(match);
    });
  }

  offerDraw(seat: Seat): void {
    this.#act(seat, (match, color, now) => {
      if (match.offerDraw(color, now)) this.#broadcast(() => ({ type: 'draw:offered', by: color }));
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
      const isOpponentAway = this.#seats.some(other => other !== seat && this.#winClaimInMs(other) === 0);
      match.claimAbandonedWin(color, isOpponentAway, now);
    });
  }

  /** Offering back to an opponent who has already offered accepts the rematch. */
  offerRematch(seat: Seat): void {
    if (this.phase !== 'finished') throw new Rejection('gameNotFinished');
    if (this.#rematchOfferedBy && this.#rematchOfferedBy !== seat) return this.#startSetupPhase();
    this.#rematchOfferedBy = seat;
    this.#announceState();
  }

  acceptRematch(seat: Seat): void {
    if (this.phase !== 'finished') throw new Rejection('gameNotFinished');
    if (!this.#rematchOfferedBy || this.#rematchOfferedBy === seat) throw new Rejection('noRematchOffer');
    this.#startSetupPhase();
  }

  /** Rooms in the setup phase or with a running game never expire: their timers always end them. */
  isExpired(now: number): boolean {
    if (this.phase === 'setup' || this.phase === 'playing') return false;
    const { emptyRoomMs, finishedRoomMs } = this.#services.settings;
    const finishedAt = this.#finishedAt ?? 0;
    if (this.#isEmpty() && now - Math.max(this.#emptySince ?? 0, finishedAt) >= emptyRoomMs) return true;
    return this.phase === 'finished' && now - finishedAt >= finishedRoomMs;
  }

  close(): void {
    this.#cancelTimer();
    for (const { client } of this.#seats) client?.close('roomClosed');
  }

  #now(): number {
    return this.#services.time.now();
  }

  #isEmpty(): boolean {
    return this.#seats.every(({ client }) => !client);
  }

  #freeSeatNumber(): PlayerNumber {
    if (this.#seats.length === 0) return 0;
    if (this.#seats.length === 1) return 1;
    throw new Rejection('roomFull');
  }

  /** A room waits for at most one thing at a time: the end of the setup phase or a flag fall. */
  #setTimer(delayMs: number, callback: () => void): void {
    this.#cancelTimer();
    this.#cancelTimer = this.#services.time.after(delayMs, callback);
  }

  #startSetupPhase(): void {
    const { setupPhaseMs } = this.#services.settings;
    this.#match = undefined;
    this.#result = undefined;
    this.#finishedAt = undefined;
    this.#rematchOfferedBy = undefined;
    for (const seat of this.#seats) {
      seat.setup = undefined;
      seat.color = undefined;
    }
    this.#setupEndsAt = this.#now() + setupPhaseMs;
    this.#setTimer(setupPhaseMs, () => this.#startMatch());
    this.#announceState();
  }

  #startMatch(): void {
    const firstColor = this.#services.pickColor();
    for (const seat of this.#seats) seat.color = seat.number === 0 ? firstColor : opponentOf(firstColor);
    const setups = byColor(this.#seats, seat => seat.setup ?? seat.defaultSetup ?? CLASSICAL_SETUP);
    const now = this.#now();
    const match = new Match(setups, this.#options.timeControl, now + this.#services.settings.lookMs);
    this.#match = match;
    this.#setupEndsAt = undefined;
    this.#awaitFlagFall(match);
    this.#announceState();
    this.#broadcast(seat => ({ type: 'game:start', ...gameStart(seat, this.#seats, match, now) }));
  }

  /** Runs a player's action in the current game and, if it ended the game, tells both players. */
  #act(seat: Seat, action: (match: Match, color: Color, now: number) => void): void {
    const match = this.#match;
    if (!match || match.end || !seat.color) throw new Rejection('gameNotRunning');
    try {
      action(match, seat.color, this.#now());
    } finally {
      // Also after a rejection: the action may have come after the player's flag had fallen.
      this.#finishIfOver(match);
    }
  }

  #awaitFlagFall(match: Match): void {
    const flagFallsAt = match.clock.flagFallsAt;
    if (flagFallsAt === undefined) return;
    this.#setTimer(Math.max(1, Math.ceil(flagFallsAt - this.#now())), () => {
      match.checkFlag(this.#now());
      this.#finishIfOver(match);
      this.#awaitFlagFall(match);
    });
  }

  #finishIfOver(match: Match): void {
    const { end } = match;
    if (!end || this.#result) return;
    this.#cancelTimer();
    const { archive, time, reportError } = this.#services;
    const date = time.date();
    this.#finishedAt = this.#now();
    const result = gameResult(end, this.#seats, match, this.#finishedAt, date);
    this.#result = result;
    this.#broadcast(() => ({ type: 'game:end', ...result }));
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
    const countedFrom = Math.max(awaySince, match.clock.startsAt);
    return Math.max(0, Math.ceil(countedFrom + this.#services.settings.winClaimMs - this.#now()));
  }

  #announceState(): void {
    const { phase } = this;
    const players = this.#seats.map(seat => playerState(seat, this.#winClaimInMs(seat)));
    const setupEndsInMs =
      this.#setupEndsAt === undefined ? null : Math.max(0, Math.ceil(this.#setupEndsAt - this.#now()));
    this.#broadcast(({ number }) => ({
      type: 'room:state',
      phase,
      ...this.#options,
      you: number,
      players,
      setupEndsInMs,
      rematchOfferedBy: this.#rematchOfferedBy?.number ?? null,
    }));
  }

  #broadcast(messageFor: (seat: Seat) => ServerMessage): void {
    for (const seat of this.#seats) seat.client?.send(messageFor(seat));
  }
}
