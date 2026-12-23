import type { HistoryEntry } from 'server/protocol';
import { onDestroy } from 'svelte';
import { openEngineWorker } from './browserEngine.ts';
import { Engine } from './engine.ts';
import { type AnalysesView, GameAnalyses } from './gameAnalyses.ts';
import type { FairPlay } from './liveGames.ts';

export interface ShownAnalyses {
  readonly view: AnalysesView;
  retry(): void;
}

/** Analyses the finished games of a screen as long as it is open. To be called while it is being built. */
export const analyseGames = (fairPlay: FairPlay, games: () => readonly HistoryEntry[]): ShownAnalyses => {
  let view = $state.raw<AnalysesView>({ state: 'done', reviews: new Map() });
  const analyses = new GameAnalyses(new Engine(openEngineWorker, fairPlay), fairPlay, next => (view = next));
  $effect(() => analyses.show(games().map(({ pgn }) => pgn)));
  onDestroy(() => analyses.close());
  return {
    get view() {
      return view;
    },
    retry: () => analyses.retry(),
  };
};
