import type { Color } from 'rules';
import type { Clocks, TimeControl } from './protocol.ts';

/** Both players' remaining time. Every `now` is a reading of the same steady clock, in milliseconds. */
export class ChessClock {
  readonly startsAt: number;
  readonly #incrementMs: number;
  readonly #remaining: Record<Color, number>;
  #running: Color | undefined = 'white';
  #runningSince: number;

  constructor({ initialSeconds, incrementSeconds }: TimeControl, startsAt: number) {
    this.startsAt = startsAt;
    this.#runningSince = startsAt;
    this.#incrementMs = incrementSeconds * 1000;
    this.#remaining = { white: initialSeconds * 1000, black: initialSeconds * 1000 };
  }

  remaining(color: Color, now: number): number {
    const spent = color === this.#running ? Math.max(0, now - this.#runningSince) : 0;
    return Math.max(0, this.#remaining[color] - spent);
  }

  /** The moment at which the running player's time is used up. */
  get flagFallsAt(): number | undefined {
    return this.#running && this.#runningSince + this.#remaining[this.#running];
  }

  flagged(now: number): Color | undefined {
    return this.#running && this.remaining(this.#running, now) <= 0 ? this.#running : undefined;
  }

  /** The running player has moved. */
  press(now: number): void {
    const mover = this.#running;
    if (!mover) throw new Error('The clock has stopped');
    this.#remaining[mover] = this.remaining(mover, now) + this.#incrementMs;
    this.#running = mover === 'white' ? 'black' : 'white';
    this.#runningSince = now;
  }

  stop(now: number): void {
    if (this.#running) this.#remaining[this.#running] = this.remaining(this.#running, now);
    this.#running = undefined;
  }

  reading(now: number): Clocks {
    return {
      whiteMs: Math.ceil(this.remaining('white', now)),
      blackMs: Math.ceil(this.remaining('black', now)),
      running: this.#running ?? null,
      startsInMs: this.#running ? Math.max(0, Math.ceil(this.startsAt - now)) : 0,
    };
  }
}
