<script lang="ts">
  import { scoreOf, type SeriesLength } from 'rules';
  import { LOCAL_NAMES, type LocalView } from './localPlay.ts';
  import { seriesEndText } from './seriesText.ts';

  interface Props {
    view: LocalView;
    seriesLength: SeriesLength | null;
    onnext: () => void;
  }

  const { view, seriesLength, onnext }: Props = $props();

  const isSeriesRunning = $derived(seriesLength !== null && !view.seriesEnd);
</script>

{#if view.seriesEnd}
  <div class="status" role="status">
    <strong>{seriesEndText(view.seriesEnd, LOCAL_NAMES, scoreOf(view.games))}</strong>
    <p>A rematch is a new series of {seriesLength} games.</p>
  </div>
{/if}
<div class="buttons">
  <button class="active" onclick={onnext}>{isSeriesRunning ? 'Next game' : 'Rematch'}</button>
</div>
