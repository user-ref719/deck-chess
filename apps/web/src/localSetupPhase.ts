import type { PlayerNumber } from 'rules';
import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';

/**
 * Two people build their setups in one browser, one after the other. The first setup stays in here
 * until the second one is ready, and so do the setups the first player saved meanwhile: the library is
 * shared, and a new entry in it would give the first setup away.
 */
export class LocalSetupPhase {
  readonly #library: SetupLibrary;
  readonly #knownIds: ReadonlySet<string>;
  #hiddenIds: ReadonlySet<string> = new Set();
  #firstCode: string | undefined;

  constructor(library: SetupLibrary) {
    this.#library = library;
    this.#knownIds = new Set(library.list().map(({ id }) => id));
  }

  /** The player who is building now. */
  get builder(): PlayerNumber {
    return this.#firstCode === undefined ? 0 : 1;
  }

  get hidesSavedSetups(): boolean {
    return this.#hiddenIds.size > 0;
  }

  savedSetups(): SavedSetup[] {
    return this.#library.list().filter(({ id }) => !this.#hiddenIds.has(id));
  }

  /** Takes the setup of the player who is building; returns both setups after the second one. */
  submit(code: string): [string, string] | undefined {
    if (this.#firstCode !== undefined) return [this.#firstCode, code];
    this.#firstCode = code;
    const newIds = this.#library.list().map(({ id }) => id).filter(id => !this.#knownIds.has(id));
    this.#hiddenIds = new Set(newIds);
    return undefined;
  }
}
