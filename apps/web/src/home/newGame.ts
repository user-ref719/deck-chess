import { SERIES_LENGTHS, type SeriesLength } from 'rules';
import { SETUP_MINUTES, type SetupMinutes, type TimeControl } from 'server/protocol';
import { type Level, LEVELS, readLevel, type StoredLevel } from '../computer/levels.ts';
import type { SetupStorage } from '../setupLibrary.ts';
import { TextStore } from '../textStore.ts';

export const OPPONENTS = ['friend', 'computer', 'device'] as const;
export type Opponent = (typeof OPPONENTS)[number];

/** Everything that can be chosen for a new game. What does not concern the chosen opponent is kept for another time. */
export interface GameChoices {
  opponent: Opponent;
  /** Null for free play. */
  seriesLength: SeriesLength | null;
  timeControl: TimeControl;
  setupMinutes: SetupMinutes;
  level: Level;
}

export const TIME_CONTROLS: readonly TimeControl[] = [
  { initialSeconds: 3 * 60, incrementSeconds: 2 },
  { initialSeconds: 5 * 60, incrementSeconds: 3 },
  { initialSeconds: 10 * 60, incrementSeconds: 0 },
  { initialSeconds: 10 * 60, incrementSeconds: 5 },
  { initialSeconds: 15 * 60, incrementSeconds: 10 },
  { initialSeconds: 30 * 60, incrementSeconds: 20 },
];

export const FIRST_CHOICES: GameChoices = {
  opponent: 'friend',
  seriesLength: 4,
  timeControl: { initialSeconds: 5 * 60, incrementSeconds: 3 },
  setupMinutes: 1,
  level: 1,
};

const CHOICES_KEY = 'deck-chess.newGame';

type Stored = Partial<Record<keyof GameChoices, unknown>> & StoredLevel;

const oneOf = <T>(allowed: readonly T[], value: unknown, otherwise: T): T =>
  allowed.find(candidate => candidate === value) ?? otherwise;

const timeControlOf = (value: unknown): TimeControl => {
  const { initialSeconds, incrementSeconds } = (value ?? {}) as Partial<Record<keyof TimeControl, unknown>>;
  const known = TIME_CONTROLS.find(
    choice => choice.initialSeconds === initialSeconds && choice.incrementSeconds === incrementSeconds,
  );
  return known ?? FIRST_CHOICES.timeControl;
};

/** What was chosen the last time in this browser. Whatever is missing or damaged is as on the first visit. */
export class ChoiceMemory {
  readonly #store: TextStore;

  constructor(storage: SetupStorage | undefined) {
    this.#store = new TextStore(storage);
  }

  get choices(): GameChoices {
    const { opponent, seriesLength, timeControl, setupMinutes, level, levelCount } = this.#stored();
    return {
      opponent: oneOf(OPPONENTS, opponent, FIRST_CHOICES.opponent),
      seriesLength: seriesLength === null ? null : oneOf(SERIES_LENGTHS, seriesLength, 4),
      timeControl: timeControlOf(timeControl),
      setupMinutes: oneOf(SETUP_MINUTES, setupMinutes, FIRST_CHOICES.setupMinutes),
      level: readLevel({ level, levelCount }) ?? FIRST_CHOICES.level,
    };
  }

  set choices(choices: GameChoices) {
    this.#store.write(CHOICES_KEY, JSON.stringify({ ...choices, levelCount: LEVELS.length }));
  }

  #stored(): Stored {
    try {
      const stored: unknown = JSON.parse(this.#store.read(CHOICES_KEY) ?? '{}');
      return typeof stored === 'object' && stored !== null ? stored : {};
    } catch {
      return {};
    }
  }
}
