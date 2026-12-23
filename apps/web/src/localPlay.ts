import { nextWhite, type PlayerNumber, type SeriesLength } from 'rules';
import { LocalSetupPhase } from './localSetupPhase.ts';
import { OfflinePlay, type OfflineView } from './offlinePlay.ts';
import type { PlayerNames } from './seriesText.ts';
import type { SetupLibrary } from './setupLibrary.ts';

export const LOCAL_NAMES: PlayerNames = ['Player 1', 'Player 2'];

export interface LocalView extends OfflineView {
  setupPhase: LocalSetupPhase;
}

const drawWhite = (): PlayerNumber => (Math.random() < 0.5 ? 0 : 1);

/** Free play or a series of two people who share this screen. */
export class LocalPlay extends OfflinePlay {
  readonly #library: SetupLibrary;
  readonly #drawWhite: () => PlayerNumber;
  #setupPhase: LocalSetupPhase;

  constructor(seriesLength: SeriesLength | null, library: SetupLibrary, pickWhite: () => PlayerNumber = drawWhite) {
    super(seriesLength, LOCAL_NAMES);
    this.#library = library;
    this.#drawWhite = pickWhite;
    this.#setupPhase = new LocalSetupPhase(library);
  }

  override get view(): LocalView {
    return { ...super.view, setupPhase: this.#setupPhase };
  }

  submitSetup(code: string): void {
    this.requireKingRule(this.#setupPhase.builder, code);
    const setups = this.#setupPhase.submit(code);
    if (setups) this.revealGame(setups, nextWhite(this.view.games) ?? this.#drawWhite());
  }

  override startNextGame(): void {
    super.startNextGame();
    this.#setupPhase = new LocalSetupPhase(this.#library);
  }
}
