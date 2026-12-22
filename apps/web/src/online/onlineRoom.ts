import { makeUci, type NormalMove } from 'rules';
import type { ErrorCode, PlayerState, RoomState, ServerMessage, TimeControl } from 'server/protocol';
import { Connection, type EndOfConnection, type LinkStatus } from './connection.ts';
import type { Network } from './network.ts';
import { OnlineGame, type OnlineGameView } from './onlineGame.ts';
import type { PlayerMemory, SavedSeat } from './playerMemory.ts';

/** How the player gets into the room. `return` needs a seat that the browser remembers. */
export type Entry =
  | { how: 'create'; playerName: string; timeControl: TimeControl }
  | { how: 'join'; playerName: string; roomId: string }
  | { how: 'return'; seat: SavedSeat };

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
  submittedSetup: string | undefined;
  game: OnlineGameView | undefined;
  problem: Problem | undefined;
}

export interface RoomSurroundings {
  network: Network;
  memory: PlayerMemory;
  defaultSetup(): string | undefined;
  onchange(view: OnlineView): void;
}

/** These answers mean that the remembered seat does not exist any more. */
const SEAT_IS_GONE: readonly string[] = ['roomNotFound', 'wrongPlayerToken', 'roomClosed'];

export const opponentIn = (room: RoomState): PlayerState | undefined => room.players[1 - room.you];

/** One player's side of a room: turns the server's messages into a view and the player's wishes into messages. */
export class OnlineRoom {
  readonly #entry: Entry;
  readonly #surroundings: RoomSurroundings;
  readonly #connection: Connection;
  #game: OnlineGame | undefined;
  /** Whether the next room state is the first one after (re)connecting. */
  #hasJustConnected = false;
  #view: OnlineView;

  constructor(entry: Entry, surroundings: RoomSurroundings) {
    this.#entry = entry;
    this.#surroundings = surroundings;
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
    this.#update({});
  }

  claimDraw(nextMove?: NormalMove): void {
    this.#connection.send({ type: 'draw:claim', uci: nextMove && makeUci(nextMove) });
  }

  /** Offering a rematch back to an opponent who has already offered one accepts it. */
  request(type: 'draw:offer' | 'draw:accept' | 'resign' | 'win:claim' | 'rematch:offer'): void {
    this.#connection.send({ type });
  }

  /** See `Connection.check`. */
  checkConnection(): void {
    this.#connection.check();
  }

  leave(): void {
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
      const { playerName, timeControl } = this.#entry;
      this.#connection.send({ type: 'room:create', mode: 'colorBlind', timeControl, playerName, defaultSetup });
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
      case 'game:start':
        this.#game = new OnlineGame(message, now);
        break;
      case 'game:sync':
        this.#resumeGame(message, now);
        break;
      case 'move:ok':
        this.#game?.confirmMove(message.uci, message, now);
        break;
      case 'move:rejected':
        this.#game?.rejectMove();
        break;
      case 'draw:offered':
        this.#game?.offerDraw(message.by);
        break;
      case 'game:end':
        this.#game?.finish(message, now);
        break;
      case 'error':
        // In a room the rest are harmless: they come when two things cross on the way, and the
        // server's other messages already tell how things stand.
        if (!this.#view.seat || SEAT_IS_GONE.includes(message.code)) this.#stop(message);
        return;
    }
    this.#update({});
  }

  #sitDown(seat: SavedSeat): void {
    this.#surroundings.memory.keepSeat(seat);
    this.#update({ seat });
  }

  #showRoom(room: RoomState, now: number): void {
    if (room.phase === 'setup') this.#game = undefined;
    const submittedSetup = room.phase === 'setup' ? this.#view.submittedSetup : undefined;
    const isLost = this.#hasJustConnected && submittedSetup !== undefined && !room.players[room.you]?.ready;
    if (isLost) this.#connection.send({ type: 'setup:submit', setup: submittedSetup });
    this.#hasJustConnected = false;
    this.#update({ room, roomReadAt: now, submittedSetup });
  }

  #resumeGame(message: Extract<ServerMessage, { type: 'game:sync' }>, now: number): void {
    const game = this.#game?.isStillRunning(message) ? this.#game : new OnlineGame(message, now);
    this.#game = game;
    const lostMove = game.resume(message.moves, message, now);
    if (lostMove) this.#connection.send({ type: 'move', uci: lostMove });
  }

  #stop({ code, message }: Problem): void {
    this.#connection.close();
    const { seat } = this.#view;
    if (seat && SEAT_IS_GONE.includes(code)) this.#surroundings.memory.forgetSeat(seat.roomId);
    this.#update({ problem: { code, message } });
  }

  #update(changes: Partial<OnlineView>): void {
    this.#view = { ...this.#view, ...changes, link: this.#connection.status, game: this.#game?.view };
    this.#surroundings.onchange(this.#view);
  }
}
