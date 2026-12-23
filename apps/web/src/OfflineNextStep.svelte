<script lang="ts">
  import { scoreOf, type SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import type { OfflineView } from './offlinePlay.ts';
  import { type PlayerNames, seriesEndText } from './seriesText.ts';

  interface Props {
    view: OfflineView;
    names: PlayerNames;
    seriesLength: SeriesLength | null;
    onnext: () => void;
    /** What else can be done now. */
    other?: Snippet | undefined;
  }

  const { view, names, seriesLength, onnext, other }: Props = $props();

  const isSeriesRunning = $derived(seriesLength !== null && !view.seriesEnd);
</script>

{#if view.seriesEnd}
  <div class="status" role="status">
    <strong>{seriesEndText(view.seriesEnd, names, scoreOf(view.games))}</strong>
    <p>A rematch is a new series of {seriesLength} games.</p>
  </div>
{/if}
<div class="buttons">
  <button class="active" onclick={onnext}>{isSeriesRunning ? 'Next game' : 'Rematch'}</button>
  {#if !isSeriesRunning}{@render other?.()}{/if}
</div>
