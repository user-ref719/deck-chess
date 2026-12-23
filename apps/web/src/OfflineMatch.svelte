<script lang="ts">
  import { colorOf, type NormalMove, type PlayerNumber, type SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import type { ShownAnalyses } from './analysis/gameAnalyses.svelte.ts';
  import CopyPgnButtons from './CopyPgnButtons.svelte';
  import OfflineGameScreen, { type ClaimButton } from './OfflineGameScreen.svelte';
  import OfflineNextStep from './OfflineNextStep.svelte';
  import type { OfflineView } from './offlinePlay.ts';
  import ResultPanel from './ResultPanel.svelte';
  import ScoreLine from './ScoreLine.svelte';
  import SeriesSummary from './SeriesSummary.svelte';
  import type { PlayerNames } from './seriesText.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import type { Sounds } from './soundCues.ts';

  /** Everything between the choice of the format and the summary, for all matches without the server. */
  interface Props {
    view: OfflineView;
    names: PlayerNames;
    seriesLength: SeriesLength | null;
    /** The only person at the screen; without it two people share it. */
    player?: PlayerNumber;
    library: SetupLibrary;
    sounds: Sounds;
    analyses: ShownAnalyses;
    onplay: (move: NormalMove) => void;
    onclaim: (nextMove?: NormalMove) => void;
    onnext: () => void;
    setup: Snippet;
    /** The buttons of the running game. */
    controls: Snippet<[ClaimButton]>;
    leaving: Snippet;
    /** What can be done instead of a rematch. */
    other?: Snippet;
  }

  const {
    view,
    names,
    seriesLength,
    player,
    library,
    sounds,
    analyses,
    onplay,
    onclaim,
    onnext,
    setup,
    controls,
    leaving,
    other,
  }: Props = $props();

  const game = $derived(view.game);
  const outcome = $derived(game?.outcome);
  const pgn = $derived(outcome && view.games.at(-1)?.pgn);
  const color = $derived(game && player !== undefined ? colorOf(player, game.white) : undefined);
  const verdict = $derived(color && outcome?.winner ? (outcome.winner === color ? 'You won!' : 'You lost.') : '');
</script>

{#snippet nextStep()}
  <OfflineNextStep {view} {names} {seriesLength} {onnext} {other} />
{/snippet}

{#snippet result(analysis: Snippet)}
  {#if outcome}
    <ResultPanel
      {outcome}
      {verdict}
      pgn={pgn ?? ''}
      {library}
      games={view.games}
      {names}
      next={nextStep}
      {analysis}
      footer={leaving}
    />
  {/if}
{/snippet}

<ScoreLine {names} games={view.games} gameNumber={view.gameNumber} {seriesLength} />
{#if game}
  <OfflineGameScreen {game} {names} player={color} {sounds} {onplay} {onclaim} {analyses} {pgn} {controls} {result} />
{:else if view.seriesEnd}
  <main class="sheet panel">
    <h1>The series is over</h1>
    {@render nextStep()}
    <CopyPgnButtons games={view.games} />
  </main>
{:else}
  {@render setup()}
{/if}
{#if view.seriesEnd && view.games.length > 0}
  <SeriesSummary {library} games={view.games} {names} analyses={analyses.view} />
{/if}
