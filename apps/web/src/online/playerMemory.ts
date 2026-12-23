import type { SetupStorage } from '../setupLibrary.ts';
import { TextStore } from '../textStore.ts';

/** A player's place in a room. Whoever knows the token is this player. */
export interface SavedSeat {
  roomId: string;
  playerToken: string;
  /** Only the player who created the room has it. */
  inviteLink?: string;
  /** When the player was in the room the last time, in milliseconds since 1970. */
  seenAt?: number;
}

const NAME_KEY = 'deck-chess.playerName';
const SEATS_KEY = 'deck-chess.seats';
const MUTED_KEY = 'deck-chess.muted';
const ENGINE_OFF_KEY = 'deck-chess.engineOff';
const MAX_SEATS = 20;
/** The server closes a room that nobody has been in for so long. */
const ROOM_LIFETIME_MS = 30 * 60_000;

const isSavedSeat = (value: unknown): value is SavedSeat => {
  if (typeof value !== 'object' || value === null) return false;
  const { roomId, playerToken, inviteLink, seenAt } = value as Record<keyof SavedSeat, unknown>;
  return (
    typeof roomId === 'string' &&
    typeof playerToken === 'string' &&
    (inviteLink === undefined || typeof inviteLink === 'string') &&
    (seenAt === undefined || typeof seenAt === 'number')
  );
};

const parseSeats = (text: string | undefined): SavedSeat[] => {
  try {
    const stored: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(stored) ? stored.filter(isSavedSeat) : [];
  } catch {
    return [];
  }
};

/**
 * What the browser remembers about its player: the name, the seats in rooms and whether the
 * sounds and the engine of the analysis board are off. If the storage fails, all of it lasts until the page is closed.
 */
export class PlayerMemory {
  readonly #store: TextStore;

  constructor(storage: SetupStorage | undefined) {
    this.#store = new TextStore(storage);
  }

  get name(): string {
    return this.#store.read(NAME_KEY) ?? '';
  }

  set name(name: string) {
    this.#store.write(NAME_KEY, name);
  }

  get isMuted(): boolean {
    return this.#store.read(MUTED_KEY) === 'true';
  }

  set isMuted(isMuted: boolean) {
    this.#store.write(MUTED_KEY, String(isMuted));
  }

  /** Whether the engine thinks along on the analysis board. */
  get isEngineOn(): boolean {
    return this.#store.read(ENGINE_OFF_KEY) !== 'true';
  }

  set isEngineOn(isOn: boolean) {
    this.#store.write(ENGINE_OFF_KEY, String(!isOn));
  }

  seat(roomId: string): SavedSeat | undefined {
    return this.#seats().find(seat => seat.roomId === roomId);
  }

  /** The room in which the player was last, if it can still be open. */
  recentRoom(now: number): string | undefined {
    const seat = this.#seats().at(-1);
    return seat?.seenAt !== undefined && now - seat.seenAt < ROOM_LIFETIME_MS ? seat.roomId : undefined;
  }

  keepSeat(seat: SavedSeat): void {
    this.#store.write(SEATS_KEY, JSON.stringify([...this.#seatsExcept(seat.roomId), seat].slice(-MAX_SEATS)));
  }

  forgetSeat(roomId: string): void {
    this.#store.write(SEATS_KEY, JSON.stringify(this.#seatsExcept(roomId)));
  }

  #seats(): SavedSeat[] {
    return parseSeats(this.#store.read(SEATS_KEY));
  }

  #seatsExcept(roomId: string): SavedSeat[] {
    return this.#seats().filter(seat => seat.roomId !== roomId);
  }
}
