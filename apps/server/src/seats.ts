import type { PlayerNumber } from 'rules';
import type { ServerMessage } from './protocol.ts';
import { randomText } from './randomness.ts';
import { Rejection } from './rejection.ts';
import type { Client, Seat } from './seat.ts';

const TOKEN_LENGTH = 32;

/** The two players of a room, whether they are connected or not. */
export class Seats {
  readonly #seats: Seat[] = [];
  #emptySince = 0;

  get all(): readonly Seat[] {
    return this.#seats;
  }

  /** Undefined as long as somebody is connected. */
  get emptySince(): number | undefined {
    return this.#seats.every(({ client }) => !client) ? this.#emptySince : undefined;
  }

  add(client: Client, name: string, defaultSetup: string | undefined): Seat {
    const seat: Seat = {
      number: this.#freeNumber(), name, token: randomText(TOKEN_LENGTH), defaultSetup, client,
      setup: undefined, color: undefined, wantsNextGame: false, awaySince: undefined,
    };
    this.#seats.push(seat);
    return seat;
  }

  reconnect(client: Client, token: string): Seat {
    const seat = this.#seats.find(candidate => candidate.token === token);
    if (!seat) throw new Rejection('wrongPlayerToken');
    const previousClient = seat.client;
    seat.client = client;
    seat.awaySince = undefined;
    previousClient?.close('replaced');
    return seat;
  }

  /** Returns false if the player already came back through another connection. */
  disconnect(seat: Seat, client: Client, now: number): boolean {
    if (seat.client !== client) return false;
    seat.client = undefined;
    seat.awaySince = now;
    this.#emptySince = now;
    return true;
  }

  broadcast(messageFor: (seat: Seat) => ServerMessage): void {
    for (const seat of this.#seats) seat.client?.send(messageFor(seat));
  }

  close(): void {
    for (const { client } of this.#seats) client?.close('roomClosed');
  }

  #freeNumber(): PlayerNumber {
    if (this.#seats.length === 0) return 0;
    if (this.#seats.length === 1) return 1;
    throw new Rejection('roomFull');
  }
}
