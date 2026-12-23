import type { Network } from '../online/network.ts';
import type { SetupStorage } from '../setupLibrary.ts';

/** What everything that shows or calculates a score has to respect (Section 4.3 of DESIGN.md). */
export interface FairPlay {
  /** Whether an online game is going on, in this tab or in another one of this browser. */
  readonly isGameRunning: boolean;
  /** Calls `listener` whenever that has changed. Returns a function that ends it. */
  subscribe(listener: () => void): () => void;
}

export const LIVE_GAMES_KEY = 'deck-chess.liveGames';

type Notes = Record<string, number>;

const parseNotes = (text: string | null | undefined): Notes => {
  try {
    const stored: unknown = JSON.parse(text ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    return Object.fromEntries(Object.entries(stored).filter(([, until]) => typeof until === 'number'));
  } catch {
    return {};
  }
};

/**
 * The online games that are running in this browser: for each room, until when at the latest. All tabs
 * share them through the browser's storage; without storage they are known in this tab only.
 */
export class LiveGames implements FairPlay {
  readonly #storage: SetupStorage | undefined;
  readonly #clock: Pick<Network, 'now' | 'after'>;
  readonly #listeners = new Set<() => void>();
  #unstored: Notes = {};
  #wasRunning = false;
  #cancelAlarm = (): void => {};

  constructor(storage: SetupStorage | undefined, clock: Pick<Network, 'now' | 'after'>) {
    this.#storage = storage;
    this.#clock = clock;
    this.refresh();
  }

  get isGameRunning(): boolean {
    return this.runningRoom !== undefined;
  }

  get runningRoom(): string | undefined {
    const now = this.#clock.now();
    return Object.entries(this.#notes()).find(([, until]) => until > now)?.[0];
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  /** The game in this room goes on, but it cannot last longer than `until`. */
  note(roomId: string, until: number): void {
    this.#write({ ...this.#notes(), [roomId]: until });
  }

  /** No game is running in this room any more. */
  remove(roomId: string): void {
    const { [roomId]: known, ...others } = this.#notes();
    if (known !== undefined) this.#write(others);
  }

  /** To be called when another tab may have changed something or time may have passed unnoticed. */
  refresh(): void {
    this.#cancelAlarm();
    const now = this.#clock.now();
    const ends = Object.values(this.#notes()).filter(until => until > now);
    if (ends.length > 0) {
      // Longer waits do not fit into the browser's timers; then it just looks again earlier.
      const wait = Math.min(Math.max(...ends) - now, 60 * 60 * 1000);
      this.#cancelAlarm = this.#clock.after(wait, () => this.refresh());
    }
    const isRunning = ends.length > 0;
    if (isRunning === this.#wasRunning) return;
    this.#wasRunning = isRunning;
    for (const listener of [...this.#listeners]) listener();
  }

  #notes(): Notes {
    try {
      return { ...parseNotes(this.#storage?.getItem(LIVE_GAMES_KEY)), ...this.#unstored };
    } catch {
      return this.#unstored;
    }
  }

  #write(notes: Notes): void {
    const now = this.#clock.now();
    const current = Object.fromEntries(Object.entries(notes).filter(([, until]) => until > now));
    try {
      if (!this.#storage) throw new Error('No storage');
      this.#unstored = {};
      this.#storage.setItem(LIVE_GAMES_KEY, JSON.stringify(current));
    } catch {
      this.#unstored = current;
    }
    this.refresh();
  }
}
