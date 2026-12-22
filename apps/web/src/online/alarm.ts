import type { Network } from './network.ts';

/** One call in the future. Setting it again replaces the earlier call. */
export class Alarm {
  readonly #network: Pick<Network, 'after'>;
  #cancel: (() => void) | undefined;

  constructor(network: Pick<Network, 'after'>) {
    this.#network = network;
  }

  get isSet(): boolean {
    return this.#cancel !== undefined;
  }

  set(delayMs: number, callback: () => void): void {
    this.cancel();
    this.#cancel = this.#network.after(delayMs, () => {
      this.#cancel = undefined;
      callback();
    });
  }

  cancel(): void {
    this.#cancel?.();
    this.#cancel = undefined;
  }
}
