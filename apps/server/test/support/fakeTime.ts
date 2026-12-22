import type { Time } from '../../src/time.ts';

interface Alarm {
  at: number;
  callback: () => void;
}

/** Time that stands still until a test moves it forward. */
export class FakeTime implements Time {
  #now = 5000;
  readonly #alarms = new Set<Alarm>();

  now(): number {
    return this.#now;
  }

  date(): Date {
    return new Date('2026-12-22T20:00:00Z');
  }

  after(delayMs: number, callback: () => void): () => void {
    const alarm = { at: this.#now + delayMs, callback };
    this.#alarms.add(alarm);
    return () => void this.#alarms.delete(alarm);
  }

  advance(ms: number): void {
    const end = this.#now + ms;
    for (let alarm = this.#nextUntil(end); alarm; alarm = this.#nextUntil(end)) {
      this.#alarms.delete(alarm);
      // An alarm that was missed rings late; time never goes back for it.
      this.#now = Math.max(this.#now, alarm.at);
      alarm.callback();
    }
    this.#now = end;
  }

  /** Lets time pass without waking anybody, like a server that is too busy to run its timers. */
  advanceWithoutAlarms(ms: number): void {
    this.#now += ms;
  }

  #nextUntil(end: number): Alarm | undefined {
    return [...this.#alarms].filter(({ at }) => at <= end).sort((a, b) => a.at - b.at)[0];
  }
}
