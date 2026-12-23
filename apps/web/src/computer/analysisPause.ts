import type { FairPlay } from '../analysis/liveGames.ts';

/** Keeps the analysis of finished games away while a game against the computer is running, not only an online one. */
export class AnalysisPause implements FairPlay {
  readonly #onlineGames: FairPlay;
  readonly #listeners = new Set<() => void>();
  #isPlaying = false;

  constructor(onlineGames: FairPlay) {
    this.#onlineGames = onlineGames;
  }

  get isGameRunning(): boolean {
    return this.#isPlaying || this.#onlineGames.isGameRunning;
  }

  set isPlaying(isPlaying: boolean) {
    if (isPlaying === this.#isPlaying) return;
    this.#isPlaying = isPlaying;
    for (const listener of [...this.#listeners]) listener();
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    const endOther = this.#onlineGames.subscribe(listener);
    return () => {
      this.#listeners.delete(listener);
      endOther();
    };
  }
}
