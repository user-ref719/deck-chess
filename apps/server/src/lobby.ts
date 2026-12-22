import type { RoomOptions } from './protocol.ts';
import { randomText } from './randomness.ts';
import { Rejection } from './rejection.ts';
import { Room, type RoomServices } from './room.ts';

/** Long enough that nobody can find a room by guessing. */
const ROOM_ID_LENGTH = 12;

/** All open rooms. They live in memory only. */
export class Lobby {
  readonly services: RoomServices;
  readonly #rooms = new Map<string, Room>();
  #cancelSweep: () => void = () => {};

  constructor(services: RoomServices) {
    this.services = services;
    this.#scheduleSweep();
  }

  get roomCount(): number {
    return this.#rooms.size;
  }

  createRoom(options: RoomOptions): Room {
    if (this.#rooms.size >= this.services.settings.maxRooms) throw new Rejection('serverFull');
    const room = new Room(randomText(ROOM_ID_LENGTH), options, this.services);
    this.#rooms.set(room.id, room);
    return room;
  }

  room(id: string): Room {
    const room = this.#rooms.get(id);
    if (!room) throw new Rejection('roomNotFound');
    return room;
  }

  close(): void {
    this.#cancelSweep();
    for (const room of this.#rooms.values()) room.close();
    this.#rooms.clear();
  }

  #scheduleSweep(): void {
    const { time, settings } = this.services;
    this.#cancelSweep = time.after(settings.roomSweepMs, () => {
      this.#scheduleSweep();
      this.#removeExpiredRooms();
    });
  }

  #removeExpiredRooms(): void {
    const now = this.services.time.now();
    for (const [id, room] of this.#rooms) {
      if (!room.isExpired(now)) continue;
      this.#rooms.delete(id);
      room.close();
    }
  }
}
