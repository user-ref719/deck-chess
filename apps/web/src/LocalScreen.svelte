<script lang="ts">
  import type { SeriesLength } from 'rules';
  import { analyseGames } from './analysis/gameAnalyses.svelte.ts';
  import type { FairPlay } from './analysis/liveGames.ts';
  import FormatChooser, { PRESELECTED_LENGTH } from './FormatChooser.svelte';
  import LocalGamePanel from './LocalGamePanel.svelte';
  import LocalLeaveSeries from './LocalLeaveSeries.svelte';
  import { LOCAL_NAMES, LocalPlay, type LocalView } from './localPlay.ts';
  import LocalSetupScreen from './LocalSetupScreen.svelte';
  import type { ClaimButton } from './OfflineGameScreen.svelte';
  import OfflineMatch from './OfflineMatch.svelte';
  import { offlineCues } from './offlineSounds.ts';
  import { showTopOfPage } from './page.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import type { Sounds } from './soundCues.ts';

  const { library, sounds, fairPlay }: { library: SetupLibrary; sounds: Sounds; fairPlay: FairPlay } = $props();

  let seriesLength = $state<SeriesLength | null>(PRESELECTED_LENGTH);
  let play = $state.raw<LocalPlay>();
  let view = $state.raw<LocalView>();

  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  const analyses = analyseGames(fairPlay, () => view?.games ?? []);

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
    sounds.play(offlineCues(before, view));
    // Moves and the result of a game appear next to the board, where the players are already looking.
    if (!before.game || !view.game) showTopOfPage();
  };
</script>

{#snippet leaving()}
  {#if play?.seriesLength != null && !view?.seriesEnd}
    <LocalLeaveSeries onleave={player => change(play => play.leaveSeries(player))} />
  {/if}
{/snippet}

{#snippet setup()}
  {#if play && view}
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
{/snippet}

{#snippet controls({ claiming, press }: ClaimButton)}
  {#if play && view?.game}
    <LocalGamePanel
      game={view.game}
      {claiming}
      isSeries={play.seriesLength !== null}
      onclaim={press}
      onfinish={outcome => change(play => play.finishGame(outcome))}
      footer={leaving}
    />
  {/if}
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
  <OfflineMatch
    {view}
    names={LOCAL_NAMES}
    seriesLength={play.seriesLength}
    {library}
    {sounds}
    {analyses}
    onplay={move => change(play => play.play(move))}
    onclaim={nextMove => change(play => play.claimDraw(nextMove))}
    onnext={() => change(play => play.startNextGame())}
    {setup}
    {controls}
    {leaving}
  />
{/if}

<style>
  form {
    display: grid;
    gap: 1.1rem;
  }
</style>
