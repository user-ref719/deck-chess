import type { Lobby } from './lobby.ts';
import { parseMessage } from './parseMessage.ts';
import type { ClientMessage, ServerMessage } from './protocol.ts';
import { RateLimit } from './rateLimit.ts';
import { ERROR_TEXTS, type ErrorCode, Rejection } from './rejection.ts';
import type { Room } from './room.ts';
import type { Client, CloseReason, Seat } from './seat.ts';

/** What a session needs from a WebSocket. */
export interface Wire {
  send(text: string): void;
  close(reason: CloseReason): void;
}

/** One connection. Whatever it receives, it answers with a message at worst; it never throws. */
export class Session implements Client {
  readonly #lobby: Lobby;
  readonly #wire: Wire;
  readonly #rateLimit: RateLimit;
  #place: { room: Room; seat: Seat } | undefined;
  #closed = false;

  constructor(lobby: Lobby, wire: Wire) {
    this.#lobby = lobby;
    this.#wire = wire;
    this.#rateLimit = new RateLimit(lobby.services.settings, lobby.services.time.now());
  }

  send(message: ServerMessage): void {
    this.#wire.send(JSON.stringify(message));
  }

  close(reason: CloseReason): void {
    this.#wire.close(reason);
    this.disconnected();
  }

  /** The connection is gone; the player's seat stays reserved. */
  disconnected(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#place?.room.disconnect(this.#place.seat, this);
  }

  receive(text: string): void {
    if (this.#closed) return;
    if (!this.#rateLimit.allows(this.#lobby.services.time.now())) {
      this.#sendError('tooManyMessages');
      this.close('tooManyMessages');
      return;
    }
    let type: ClientMessage['type'] | undefined;
    try {
      const message = parseMessage(text);
      type = message.type;
      this.#handle(message);
    } catch (error) {
      if (!(error instanceof Rejection)) this.#lobby.services.reportError(error);
      const code = error instanceof Rejection ? error.code : 'internalError';
      if (type === 'move') this.send({ type: 'move:rejected', reason: code });
      else this.#sendError(code);
    }
  }

  #sendError(code: ErrorCode): void {
    this.send({ type: 'error', code, message: ERROR_TEXTS[code] });
  }

  #handle(message: ClientMessage): void {
    switch (message.type) {
      case 'room:create': {
        const { seriesLength, timeControl, setupMinutes, playerName, defaultSetup } = message;
        return this.#takeSeat(
          () => this.#lobby.createRoom({ seriesLength, timeControl, setupMinutes }),
          room => room.enter(this, playerName, defaultSetup),
        );
      }
      case 'room:join':
        return this.#takeSeat(
          () => this.#lobby.room(message.roomId),
          room => room.enter(this, message.playerName, message.defaultSetup),
        );
      case 'room:reconnect':
        return this.#takeSeat(
          () => this.#lobby.room(message.roomId),
          room => room.reconnect(this, message.playerToken),
        );
      case 'keepalive':
        // Its arrival is all that matters: a server without traffic may be put to sleep.
        return;
      default:
        return this.#handleInRoom(message);
    }
  }

  #takeSeat(findRoom: () => Room, sitDown: (room: Room) => Seat): void {
    if (this.#place) throw new Rejection('alreadyInRoom');
    const room = findRoom();
    this.#place = { room, seat: sitDown(room) };
  }

  #handleInRoom(message: Exclude<ClientMessage, { type: `room:${string}` | 'keepalive' }>): void {
    if (!this.#place) throw new Rejection('notInRoom');
    const { room, seat } = this.#place;
    switch (message.type) {
      case 'setup:default':
        return room.changeDefaultSetup(seat, message.setup);
      case 'setup:submit':
        return room.submitSetup(seat, message.setup);
      case 'move':
        return room.move(seat, message.uci);
      case 'draw:offer':
        return room.offerDraw(seat);
      case 'draw:accept':
        return room.acceptDraw(seat);
      case 'draw:claim':
        return room.claimDraw(seat, message.uci);
      case 'resign':
        return room.resign(seat);
      case 'win:claim':
        return room.claimWin(seat);
      case 'rematch:offer':
        return room.offerRematch(seat);
      case 'rematch:accept':
        return room.acceptRematch(seat);
      case 'game:next':
        return room.requestNextGame(seat);
      case 'series:leave':
        return room.leaveSeries(seat);
    }
  }
}
