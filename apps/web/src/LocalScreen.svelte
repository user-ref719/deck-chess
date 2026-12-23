<script lang="ts">
  import type { SeriesLength } from 'rules';
  import { analyseGames } from './analysis/gameAnalyses.svelte.ts';
  import type { FairPlay } from './analysis/liveGames.ts';
  import CopyPgnButtons from './CopyPgnButtons.svelte';
  import FormatChooser, { PRESELECTED_LENGTH } from './FormatChooser.svelte';
  import LocalGameScreen from './LocalGameScreen.svelte';
  import LocalLeaveSeries from './LocalLeaveSeries.svelte';
  import LocalNextStep from './LocalNextStep.svelte';
  import { LOCAL_NAMES, LocalPlay, type LocalView } from './localPlay.ts';
  import LocalSetupScreen from './LocalSetupScreen.svelte';
  import { localCues } from './localSounds.ts';
  import { showTopOfPage } from './page.ts';
  import ResultPanel from './ResultPanel.svelte';
  import ScoreLine from './ScoreLine.svelte';
  import SeriesSummary from './SeriesSummary.svelte';
  import type { SetupLibrary } from './setupLibrary.ts';
  import type { Sounds } from './soundCues.ts';

  const { library, sounds, fairPlay }: { library: SetupLibrary; sounds: Sounds; fairPlay: FairPlay } = $props();

  let seriesLength = $state<SeriesLength | null>(PRESELECTED_LENGTH);
  let play = $state.raw<LocalPlay>();
  let view = $state.raw<LocalView>();

  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  const analyses = analyseGames(fairPlay, () => view?.games ?? []);
  const isSeriesRunning = $derived(play?.seriesLength != null && !view?.seriesEnd);

  const start = (event: SubmitEvent): void => {
    event.preventDefault();
    play = new LocalPlay(seriesLength, library);
    view = play.view;
    showTopOfPage();
  };

  const change = (action: (play: LocalPlay) => void): void => {
    if (!play || !view) return;
    const before = view;
    action(play);
    view = play.view;
    sounds.play(localCues(before, view));
    // The result of a game appears next to the board, where the players are already looking.
    if (!view.game?.outcome) showTopOfPage();
  };
</script>

{#snippet nextStep()}
  {#if play && view}
    <LocalNextStep {view} seriesLength={play.seriesLength} onnext={() => change(play => play.startNextGame())} />
  {/if}
{/snippet}

{#snippet leaving()}
  {#if isSeriesRunning}<LocalLeaveSeries onleave={player => change(play => play.leaveSeries(player))} />{/if}
{/snippet}

{#if !play || !view}
  <main class="card panel">
    <form onsubmit={start}>
      <h1>Play on this device</h1>
      <FormatChooser bind:seriesLength />
      <button class="active">Start</button>
    </form>
  </main>
{:else}
  <ScoreLine names={LOCAL_NAMES} games={view.games} gameNumber={view.gameNumber} seriesLength={play.seriesLength} />
  {#if view.game}
    <LocalGameScreen
      game={view.game}
      {sounds}
      isSeries={play.seriesLength !== null}
      onfinish={outcome => change(play => play.finishGame(outcome))}
      onleave={player => change(play => play.leaveSeries(player))}
      {analyses}
      pgn={view.game.outcome && view.games.at(-1)?.pgn}
    >
      {#snippet result(analysis)}
        {#if view?.game?.outcome}
          <ResultPanel
            outcome={view.game.outcome}
            pgn={view.games.at(-1)?.pgn ?? ''}
            {library}
            games={view.games}
            names={LOCAL_NAMES}
            next={nextStep}
            {analysis}
            footer={leaving}
          />
        {/if}
      {/snippet}
    </LocalGameScreen>
  {:else if view.seriesEnd}
    <main class="card panel">
      <h1>The series is over</h1>
      {@render nextStep()}
      <CopyPgnButtons games={view.games} />
    </main>
  {:else}
    <!-- A new screen for each player, so that nothing the first one did can stay visible. -->
    {#key view.setupPhase.builder}
      <LocalSetupScreen
        {library}
        {view}
        seriesLength={play.seriesLength}
        onready={code => change(play => play.submitSetup(code))}
        footer={leaving}
      />
    {/key}
  {/if}
  {#if view.seriesEnd && view.games.length > 0}
    <SeriesSummary {library} games={view.games} names={LOCAL_NAMES} analyses={analyses.view} />
  {/if}
{/if}

<style>
  form {
    display: grid;
    gap: 1.1rem;
  }
</style>
