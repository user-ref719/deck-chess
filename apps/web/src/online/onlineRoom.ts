import { makeUci, type NormalMove } from 'rules';
import type { ErrorCode, GameStart, HistoryEntry, PlayerState, RoomOptions, RoomState, ServerMessage } from 'server/protocol';
import type { LiveGames } from '../analysis/liveGames.ts';
import type { PlayerNames } from '../seriesText.ts';
import type { Sounds } from '../soundCues.ts';
import { Connection, type EndOfConnection, type LinkStatus } from './connection.ts';
import type { Network } from './network.ts';
import { OnlineGame, type OnlineGameView } from './onlineGame.ts';
import { OnlineSounds } from './onlineSounds.ts';
import type { PlayerMemory, SavedSeat } from './playerMemory.ts';

/** How the player gets into the room. `return` needs a seat that the browser remembers. */
export type Entry =
  | ({ how: 'create'; playerName: string } & RoomOptions)
  | { how: 'join'; playerName: string; roomId: string }
  | { how: 'return'; seat: SavedSeat };

/** Offering a rematch back to an opponent who has already offered one accepts it. */
export type RoomRequest =
  | 'draw:offer'
  | 'draw:accept'
  | 'resign'
  | 'win:claim'
  | 'rematch:offer'
  | 'game:next'
  | 'series:leave';

/** Why this page is not in the room, or not any more. */
export interface Problem {
  code: ErrorCode | EndOfConnection;
  /** What the server says about it, if it said anything. */
  message: string | undefined;
}

export interface OnlineView {
  link: LinkStatus;
  seat: SavedSeat | undefined;
  room: RoomState | undefined;
  /** When `room` arrived; its countdowns have been running since. */
  roomReadAt: number;
  /** The finished games of the room or the series. */
  games: readonly HistoryEntry[];
  submittedSetup: string | undefined;
  game: OnlineGameView | undefined;
  problem: Problem | undefined;
}

export interface RoomSurroundings {
  network: Network;
  memory: PlayerMemory;
  sounds: Sounds;
  /** Learns when a game is running here, so that the chess engine stays off in the whole browser. */
  liveGames: LiveGames;
  defaultSetup(): string | undefined;
  onchange(view: OnlineView): void;
}

/** The server has refused the setup, so the player has to choose another one. */
const SETUP_IS_REFUSED: readonly string[] = ['kingFileUsed', 'invalidSetup'];

/** These answers mean that the remembered seat does not exist any more. */
const SEAT_IS_GONE: readonly string[] = ['roomNotFound', 'wrongPlayerToken', 'roomClosed'];

/** The end of a game may be a little late on its way to this page. */
const LATE_MESSAGE_MS = 5000;

export const opponentIn = (room: RoomState): PlayerState | undefined => room.players[1 - room.you];

/** In the order of the player numbers. */
export const namesIn = ({ players }: RoomState): PlayerNames => [players[0]?.name ?? '', players[1]?.name ?? ''];

export const isSeriesRunning = ({ seriesLength, seriesEnd }: RoomState): boolean =>
  seriesLength !== null && seriesEnd === null;

/** One player's side of a room: turns the server's messages into a view and the player's wishes into messages. */
export class OnlineRoom {
  readonly #entry: Entry;
  readonly #surroundings: RoomSurroundings;
  readonly #connection: Connection;
  readonly #sounds: OnlineSounds;
  #game: OnlineGame | undefined;
  /** Whether the next room state is the first one after (re)connecting. */
  #hasJustConnected = false;
  #view: OnlineView;

  constructor(entry: Entry, surroundings: RoomSurroundings) {
    this.#entry = entry;
    this.#surroundings = surroundings;
    this.#sounds = new OnlineSounds(surroundings.network, surroundings.sounds);
    this.#connection = new Connection(surroundings.network, {
      opened: () => this.#enter(),
      received: message => this.#receive(message),
      statusChanged: () => this.#update({}),
      ended: reason => this.#stop({ code: reason, message: undefined }),
    });
    this.#view = {
      link: this.#connection.status,
      seat: entry.how === 'return' ? entry.seat : undefined,
      room: undefined,
      roomReadAt: 0,
      games: [],
      submittedSetup: undefined,
      game: undefined,
      problem: undefined,
    };
    this.#connection.open();
  }

  get view(): OnlineView {
    return this.#view;
  }

  submitSetup(setup: string): void {
    this.#connection.send({ type: 'setup:submit', setup });
    this.#update({ submittedSetup: setup });
  }

  sendDefaultSetup(): void {
    this.#connection.send({ type: 'setup:default', setup: this.#surroundings.defaultSetup() });
  }

  play(move: NormalMove): void {
    if (!this.#game) return;
    this.#connection.send({ type: 'move', uci: this.#game.play(move) });
    this.#sounds.moved(this.#game.view.snapshot);
    this.#update({});
  }

  claimDraw(nextMove?: NormalMove): void {
    this.#connection.send({ type: 'draw:claim', uci: nextMove && makeUci(nextMove) });
  }

  request(type: RoomRequest): void {
    this.#connection.send({ type });
  }

  /** See `Connection.check`. */
  checkConnection(): void {
    this.#connection.check();
  }

  leave(): void {
    this.#sounds.stop();
    this.#connection.close();
  }

  #enter(): void {
    this.#hasJustConnected = true;
    const { seat } = this.#view;
    if (seat) {
      this.#connection.send({ type: 'room:reconnect', roomId: seat.roomId, playerToken: seat.playerToken });
      return this.sendDefaultSetup();
    }
    const defaultSetup = this.#surroundings.defaultSetup();
    if (this.#entry.how === 'create') {
      const { playerName, seriesLength, timeControl, setupMinutes } = this.#entry;
      this.#connection.send({ type: 'room:create', seriesLength, timeControl, setupMinutes, playerName, defaultSetup });
    } else if (this.#entry.how === 'join') {
      const { playerName, roomId } = this.#entry;
      this.#connection.send({ type: 'room:join', roomId, playerName, defaultSetup });
    }
  }

  #receive(message: ServerMessage): void {
    const now = this.#surroundings.network.now();
    switch (message.type) {
      case 'heartbeat':
        return;
      case 'room:created': {
        const { roomId, playerToken, inviteLink } = message;
        return this.#sitDown({ roomId, playerToken, inviteLink });
      }
      case 'room:joined':
        return this.#sitDown({ roomId: message.roomId, playerToken: message.playerToken });
      case 'room:state':
        return this.#showRoom(message, now);
      case 'room:history':
        return this.#update({ games: message.games });
      case 'game:start':
        this.#game = this.#openGame(message, now, now);
        this.#sounds.notify();
        break;
      case 'game:sync':
        this.#resumeGame(message, now);
        break;
      case 'move:ok':
        if (this.#game?.confirmMove(message.uci, message, now)) this.#sounds.moved(this.#game.view.snapshot);
        break;
      case 'move:rejected':
        this.#game?.rejectMove();
        break;
      case 'draw:offered':
        this.#game?.offerDraw(message.by);
        if (this.#game && message.by !== this.#game.view.you) this.#sounds.notify();
        break;
      case 'game:end':
        this.#game?.finish(message, now);
        break;
      case 'error':
        if (SETUP_IS_REFUSED.includes(message.code)) this.#update({ submittedSetup: undefined });
        // In a room the rest are harmless: they come when two things cross on the way, and the
        // server's other messages already tell how things stand.
        if (!this.#view.seat || SEAT_IS_GONE.includes(message.code)) this.#stop(message);
        return;
    }
    this.#update({});
  }

  #sitDown(seat: SavedSeat): void {
    this.#noteVisit(seat);
    this.#update({ seat });
  }

  /** So that the home screen can offer the way back. */
  #noteVisit(seat: SavedSeat): void {
    this.#surroundings.memory.keepSeat({ ...seat, seenAt: Date.now() });
  }

  #showRoom(room: RoomState, now: number): void {
    if (this.#view.seat) this.#noteVisit(this.#view.seat);
    if (room.phase === 'setup') this.#game = undefined;
    // After a long absence the players may already be building for a later game.
    const isForSameGame = room.phase === 'setup' && room.gameNumber === this.#view.room?.gameNumber;
    const submittedSetup = isForSameGame ? this.#view.submittedSetup : undefined;
    const isLost = this.#hasJustConnected && submittedSetup !== undefined && !room.players[room.you]?.ready;
    if (isLost) this.#connection.send({ type: 'setup:submit', setup: submittedSetup });
    // What the page only learns by connecting again is not happening now, so it stays silent.
    if (this.#view.room && !this.#hasJustConnected) this.#sounds.roomChanged(this.#view.room, room, this.#view.games);
    this.#hasJustConnected = false;
    this.#update({ room, roomReadAt: now, submittedSetup });
  }

  #openGame(start: GameStart, now: number, revealedAt?: number): OnlineGame {
    this.#sounds.gameOpened();
    return new OnlineGame(start, now, revealedAt);
  }

  #resumeGame(message: Extract<ServerMessage, { type: 'game:sync' }>, now: number): void {
    const game = this.#game?.isStillRunning(message) ? this.#game : this.#openGame(message, now);
    this.#game = game;
    const lostMove = game.resume(message.moves, message, now);
    if (lostMove) this.#connection.send({ type: 'move', uci: lostMove });
  }

  #reportGame({ seat, room, game, problem }: OnlineView): void {
    if (!seat) return;
    const { liveGames } = this.#surroundings;
    const isGone = problem !== undefined && SEAT_IS_GONE.includes(problem.code);
    if (game && !game.result && !isGone) liveGames.note(seat.roomId, this.#latestEnd(game, room));
    // Until the server has told how things stand, an earlier note of a running game stays.
    else if (room || isGone) liveGames.remove(seat.roomId);
  }

  /** When both clocks would have run out if nobody moved any more, except for one move of the opponent. */
  #latestEnd({ clocks, clocksReadAt }: OnlineGameView, room: RoomState | undefined): number {
    const incrementMs = (room?.timeControl.incrementSeconds ?? 0) * 1000;
    return clocksReadAt + clocks.startsInMs + clocks.whiteMs + clocks.blackMs + incrementMs + LATE_MESSAGE_MS;
  }

  #stop({ code, message }: Problem): void {
    this.#connection.close();
    const { seat } = this.#view;
    if (seat && SEAT_IS_GONE.includes(code)) this.#surroundings.memory.forgetSeat(seat.roomId);
    this.#update({ problem: { code, message } });
  }

  #update(changes: Partial<OnlineView>): void {
    this.#view = { ...this.#view, ...changes, link: this.#connection.status, game: this.#game?.view };
    this.#sounds.show(this.#view);
    this.#reportGame(this.#view);
    this.#surroundings.onchange(this.#view);
  }
}
