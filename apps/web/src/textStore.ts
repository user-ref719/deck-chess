import type { SetupStorage } from './setupLibrary.ts';

/** Short texts that outlast the page. If the browser's storage fails, they last until the page is closed. */
export class TextStore {
  readonly #storage: SetupStorage | undefined;
  readonly #fallback = new Map<string, string>();

  constructor(storage: SetupStorage | undefined) {
    this.#storage = storage;
  }

  read(key: string): string | undefined {
    if (this.#fallback.has(key)) return this.#fallback.get(key);
    try {
      return this.#storage?.getItem(key) ?? undefined;
    } catch {
      return undefined;
    }
  }

  write(key: string, value: string): void {
    try {
      if (!this.#storage) throw new Error('No storage');
      this.#storage.setItem(key, value);
      this.#fallback.delete(key);
    } catch {
      this.#fallback.set(key, value);
    }
  }
}
