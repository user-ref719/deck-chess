<script lang="ts">
  import { playerOf } from 'rules';
  import { onDestroy } from 'svelte';
  import { openEngineWorker } from '../analysis/browserEngine.ts';
  import { Engine } from '../analysis/engine.ts';
  import { analyseGames } from '../analysis/gameAnalyses.svelte.ts';
  import type { FairPlay } from '../analysis/liveGames.ts';
  import LeaveSeries from '../LeaveSeries.svelte';
  import type { ClaimButton } from '../OfflineGameScreen.svelte';
  import OfflineMatch from '../OfflineMatch.svelte';
  import { browserClock } from '../online/network.ts';
  import { showTopOfPage } from '../page.ts';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import type { Sounds } from '../soundCues.ts';
  import { AnalysisPause } from './analysisPause.ts';
  import ComputerGamePanel from './ComputerGamePanel.svelte';
  import { type ComputerMemory, MATCH_KEY } from './computerMemory.ts';
  import { ComputerOpponent } from './computerOpponent.ts';
  import { ComputerPlay, type ComputerView, PLAYER, type SavedMatch } from './computerPlay.ts';
  import ComputerSetupScreen from './ComputerSetupScreen.svelte';

  interface Props {
    library: SetupLibrary;
    sounds: Sounds;
    liveGames: FairPlay;
    memory: ComputerMemory;
    /** There is no match any more, because it was given up here or in another tab. */
    onclose: () => void;
  }

  const { library, sounds, liveGames, memory, onclose }: Props = $props();

  let play = $state.raw<ComputerPlay>();
  let view = $state.raw<ComputerView>();

  // svelte-ignore state_referenced_locally: they stay the same as long as the page is open.
  const pause = new AnalysisPause(liveGames);
  const analyses = analyseGames(pause, () => view?.games ?? []);
  // svelte-ignore state_referenced_locally
  const opponent = new ComputerOpponent(new Engine(openEngineWorker, liveGames), browserClock);

  const isSeriesRunning = $derived(play?.seriesLength != null && !view?.seriesEnd);

  const show = (next: ComputerView | undefined): void => {
    // Moves and the result of a game appear next to the board, where the player is already looking.
    const isSameScreen = view && next && (view.game === undefined) === (next.game === undefined);
    pause.isPlaying = next?.game !== undefined && !next.game.outcome;
    view = next;
    if (!isSameScreen) showTopOfPage();
  };

  const openMatch = (saved: SavedMatch): void => {
    play?.close();
    const opened = new ComputerPlay(
      saved,
      {
        opponent,
        sounds,
        onchange: next => {
          memory.match = opened.saved;
          show(next);
        },
      },
      saved,
    );
    play = opened;
    show(opened.view);
  };

  const closeMatch = (): void => {
    play?.close();
    play = undefined;
    show(undefined);
    onclose();
  };

  /** Shows what the browser remembers, also when another tab has changed it. */
  const openSaved = (): void => {
    const saved = memory.match;
    if (!saved) return closeMatch();
    try {
      openMatch(saved);
    } catch {
      // The rules do not allow what is stored, so it is damaged.
      memory.match = undefined;
      closeMatch();
    }
  };

  const forget = (): void => {
    memory.match = undefined;
    closeMatch();
  };

  openSaved();
  onDestroy(() => play?.close());
</script>

<svelte:head><title>Play against the computer – Deck Chess</title></svelte:head>
<svelte:window onstorage={({ key }) => key === MATCH_KEY && openSaved()} />

{#snippet newMatch()}
  <button onclick={forget}>New match</button>
{/snippet}

{#snippet leaving()}
  {#if isSeriesRunning}
    <LeaveSeries
      question="Leave the whole series? The computer then wins it, whatever the score is."
      answers={[{ label: 'Yes, leave', onchoose: () => play?.leave() }]}
    />
  {/if}
{/snippet}

{#snippet setup()}
  {#if play && view}
    <ComputerSetupScreen
      {library}
      {view}
      names={play.names}
      seriesLength={play.seriesLength}
      oncolor={color => play?.chooseColor(color)}
      onready={code => play?.submitSetup(code)}
    >
      {#snippet footer()}
        {#if isSeriesRunning}{@render leaving()}{:else}{@render newMatch()}{/if}
      {/snippet}
    </ComputerSetupScreen>
  {/if}
{/snippet}

{#snippet controls({ claiming, press }: ClaimButton)}
  {#if play && view?.game}
    <ComputerGamePanel
      game={view.game}
      isPlayersTurn={playerOf(view.game.snapshot.position.turn, view.game.white) === PLAYER}
      canTakeBack={view.canTakeBack}
      hasEngineFailed={view.hasEngineFailed}
      {claiming}
      isSeries={play.seriesLength !== null}
      ontakeback={() => play?.takeBack()}
      onclaim={press}
      onresign={() => play?.resign()}
      onretry={() => play?.retry()}
      footer={leaving}
    />
  {/if}
{/snippet}

{#if play && view}
  <OfflineMatch
    {view}
    names={play.names}
    seriesLength={play.seriesLength}
    player={PLAYER}
    {library}
    {sounds}
    {analyses}
    onplay={move => play?.play(move)}
    onclaim={nextMove => play?.claimDraw(nextMove)}
    onnext={() => play?.startNextGame()}
    {setup}
    {controls}
    {leaving}
    other={newMatch}
  />
{/if}
