<script lang="ts">
  import type { Color } from 'rules';
  import { onDestroy } from 'svelte';
  import type { PlayerMemory } from '../online/playerMemory.ts';
  import { showTopOfPage } from '../page.ts';
  import type { Sounds } from '../soundCues.ts';
  import AnalysisBoard from './AnalysisBoard.svelte';
  import AnalysisForm from './AnalysisForm.svelte';
  import { ANALYSIS_PARAMETER, readBoardQuery } from './boardAddress.ts';
  import type { LiveGames } from './liveGames.ts';
  import { Variations } from './variations.ts';

  interface Props {
    memory: PlayerMemory;
    sounds: Sounds;
    liveGames: LiveGames;
  }

  const { memory, sounds, liveGames }: Props = $props();

  const isLinked = new URLSearchParams(location.search).has(ANALYSIS_PARAMETER);
  const linked = isLinked ? readBoardQuery(location.search) : undefined;

  /** Kept here, so that nothing is lost while the board is closed during an online game. */
  let variations = $state.raw(linked && new Variations(linked.start, linked.moves, linked.shown));
  let side = $state<Color>(linked?.side ?? 'white');

  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  let runningRoom = $state(liveGames.runningRoom);
  // svelte-ignore state_referenced_locally
  onDestroy(liveGames.subscribe(() => (runningRoom = liveGames.runningRoom)));

  const open = (next: Variations): void => {
    variations = next;
    side = 'white';
    showTopOfPage();
  };

  const close = (): void => {
    variations = undefined;
    history.replaceState(null, '', location.pathname);
    showTopOfPage();
  };
</script>

<svelte:head><title>Analysis board – Deck Chess</title></svelte:head>

{#if runningRoom !== undefined}
  <main class="card panel">
    <h1>Analysis board</h1>
    <p role="status">
      You are playing an online game in this browser. Until it is over the analysis board is closed. It opens by itself
      after the game.
    </p>
    <p><a href="./?room={encodeURIComponent(runningRoom)}">Back to the game</a></p>
  </main>
{:else if variations}
  {#key variations}
    <AnalysisBoard {variations} bind:side {memory} {sounds} {liveGames} onclose={close} />
  {/key}
{:else}
  <AnalysisForm isLinkBroken={isLinked && !linked} onopen={open} />
{/if}
