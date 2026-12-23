import { isValidSetupCode } from 'rules';
import { createSubscriber } from 'svelte/reactivity';

export interface SavedSetup {
  id: string;
  name: string;
  code: string;
  /** The setup an online game uses when the setup phase runs out; at most one has this mark. */
  isDefault?: boolean;
}

export type SetupStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const MAX_NAME_LENGTH = 40;

const STORAGE_KEY = 'deck-chess.setups';

const isSavedSetup = (value: unknown): value is SavedSetup => {
  if (typeof value !== 'object' || value === null) return false;
  const { id, name, code } = value as Record<keyof SavedSetup, unknown>;
  return typeof id === 'string' && typeof name === 'string' && typeof code === 'string' && isValidSetupCode(code);
};

/** Keeps every entry that is still usable, so that one damaged entry does not cost the others. */
const parseSetups = (text: string | null): SavedSetup[] => {
  try {
    const stored: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(stored)) return [];
    const setups = stored.filter(isSavedSetup);
    return setups.filter(({ id }, index) => setups.findIndex(other => other.id === id) === index);
  } catch {
    return [];
  }
};

/** Undefined if the browser blocks storage; merely reading `localStorage` throws then. */
export const browserStorage = (): SetupStorage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

// Not crypto.randomUUID(): it is missing when the site is opened over plain HTTP, as on a phone in the local network.
const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * The player's named setups. If the storage fails, they are kept in memory until the page is closed.
 * A component that reads them is updated after every change, wherever on the page it was made.
 */
export class SetupLibrary {
  #storage: SetupStorage | undefined;
  #setups: readonly SavedSetup[] = [];
  #reportChange = (): void => {};
  readonly #expectChanges = createSubscriber(update => {
    this.#reportChange = update;
  });

  constructor(storage: SetupStorage | undefined) {
    this.#storage = storage;
  }

  get isPersistent(): boolean {
    this.#expectChanges();
    return this.#storage !== undefined;
  }

  /** Reads the storage every time, because another tab may have changed it. */
  list(): readonly SavedSetup[] {
    this.#expectChanges();
    try {
      if (this.#storage) this.#setups = parseSetups(this.#storage.getItem(STORAGE_KEY));
    } catch {
      this.#storage = undefined;
    }
    return this.#setups;
  }

  defaultSetup(): SavedSetup | undefined {
    return this.list().find(({ isDefault }) => isDefault === true);
  }

  save(name: string, code: string): void {
    this.#replace([...this.list(), { id: newId(), name, code }]);
  }

  change(id: string, changes: Partial<Pick<SavedSetup, 'name' | 'code'>>): void {
    this.#replace(this.list().map(setup => (setup.id === id ? { ...setup, ...changes } : setup)));
  }

  /** Without an id no setup is the default any more. */
  setDefault(id: string | undefined): void {
    this.#replace(this.list().map(({ isDefault, ...setup }) => (setup.id === id ? { ...setup, isDefault: true } : setup)));
  }

  remove(id: string): void {
    this.#replace(this.list().filter(setup => setup.id !== id));
  }

  #replace(setups: readonly SavedSetup[]): void {
    this.#setups = setups;
    try {
      this.#storage?.setItem(STORAGE_KEY, JSON.stringify(setups));
    } catch {
      this.#storage = undefined;
    }
    this.#reportChange();
  }
}
