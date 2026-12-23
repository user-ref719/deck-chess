<script lang="ts">
  import type { SeriesLength } from 'rules';
  import { analyseGames } from './analysis/gameAnalyses.svelte.ts';
  import type { FairPlay } from './analysis/liveGames.ts';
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

  interface Props {
    library: SetupLibrary;
    sounds: Sounds;
    fairPlay: FairPlay;
    /** Null for free play. */
    seriesLength: SeriesLength | null;
  }

  const { library, sounds, fairPlay, seriesLength }: Props = $props();

  // svelte-ignore state_referenced_locally: all of them stay the same as long as the page is open.
  const play = new LocalPlay(seriesLength, library);
  let view = $state.raw<LocalView>(play.view);
  // svelte-ignore state_referenced_locally
  const analyses = analyseGames(fairPlay, () => view.games);

  const change = (action: () => void): void => {
    const before = view;
    action();
    view = play.view;
    sounds.play(offlineCues(before, view));
    // Moves and the result of a game appear next to the board, where the players are already looking.
    if (!before.game || !view.game) showTopOfPage();
  };
</script>

{#snippet leaving()}
  {#if seriesLength !== null && !view.seriesEnd}
    <LocalLeaveSeries onleave={player => change(() => play.leaveSeries(player))} />
  {/if}
{/snippet}

{#snippet setup()}
  <!-- A new screen for each player, so that nothing the first one did can stay visible. -->
  {#key view.setupPhase.builder}
    <LocalSetupScreen
      {library}
      {view}
      {seriesLength}
      onready={code => change(() => play.submitSetup(code))}
      footer={leaving}
    />
  {/key}
{/snippet}

{#snippet controls({ claiming, press }: ClaimButton)}
  {#if view.game}
    <LocalGamePanel
      game={view.game}
      {claiming}
      isSeries={seriesLength !== null}
      onclaim={press}
      onfinish={outcome => change(() => play.finishGame(outcome))}
      footer={leaving}
    />
  {/if}
{/snippet}

<OfflineMatch
  {view}
  names={LOCAL_NAMES}
  {seriesLength}
  {library}
  {sounds}
  {analyses}
  onplay={move => change(() => play.play(move))}
  onclaim={nextMove => change(() => play.claimDraw(nextMove))}
  onnext={() => change(() => play.startNextGame())}
  {setup}
  {controls}
  {leaving}
/>
