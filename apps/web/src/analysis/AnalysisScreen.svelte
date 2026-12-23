<script lang="ts">
  import type { Color } from 'rules';
  import ClosedDuringOnlineGame from '../ClosedDuringOnlineGame.svelte';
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

<ClosedDuringOnlineGame
  {liveGames}
  title="Analysis board"
  text="Until it is over the analysis board is closed. It opens by itself after the game."
>
  {#if variations}
    {#key variations}
      <AnalysisBoard {variations} bind:side {memory} {sounds} {liveGames} onclose={close} />
    {/key}
  {:else}
    <AnalysisForm isLinkBroken={isLinked && !linked} onopen={open} />
  {/if}
</ClosedDuringOnlineGame>
