import type { Settings } from './settings.ts';

/** Allows short bursts, but only a limited number of messages per second over time. */
export class RateLimit {
  readonly #burst: number;
  readonly #perSecond: number;
  #allowance: number;
  #updatedAt: number;

  constructor({ messageBurst, messagesPerSecond }: Settings, now: number) {
    this.#burst = messageBurst;
    this.#perSecond = messagesPerSecond;
    this.#allowance = messageBurst;
    this.#updatedAt = now;
  }

  allows(now: number): boolean {
    const refilled = this.#allowance + ((now - this.#updatedAt) / 1000) * this.#perSecond;
    this.#allowance = Math.min(this.#burst, refilled);
    this.#updatedAt = now;
    if (this.#allowance < 1) return false;
    this.#allowance -= 1;
    return true;
  }
}
