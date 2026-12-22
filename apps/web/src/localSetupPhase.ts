import { type Color, Position } from 'rules';
import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';

/**
 * Two people build their setups in one browser: White first, then Black. White's setup stays in
 * here until Black is ready, and so do the setups White saved meanwhile: the library is shared, and
 * a new entry in it would give White's setup away.
 */
export class LocalSetupPhase {
  readonly #library: SetupLibrary;
  readonly #knownIds: ReadonlySet<string>;
  #hiddenIds: ReadonlySet<string> = new Set();
  #whiteCode: string | undefined;

  constructor(library: SetupLibrary) {
    this.#library = library;
    this.#knownIds = new Set(library.list().map(({ id }) => id));
  }

  /** The player who is building now. */
  get color(): Color {
    return this.#whiteCode === undefined ? 'white' : 'black';
  }

  get hidesSavedSetups(): boolean {
    return this.#hiddenIds.size > 0;
  }

  savedSetups(): SavedSetup[] {
    return this.#library.list().filter(({ id }) => !this.#hiddenIds.has(id));
  }

  /** Takes the setup of the player who is building; returns the starting position after the second one. */
  submit(code: string): Position | undefined {
    if (this.#whiteCode !== undefined) return Position.fromSetups(this.#whiteCode, code);
    this.#whiteCode = code;
    const newIds = this.#library.list().map(({ id }) => id).filter(id => !this.#knownIds.has(id));
    this.#hiddenIds = new Set(newIds);
    return undefined;
  }
}
