<script lang="ts" module>
  import type { SeriesLength } from 'rules';

  export const PRESELECTED_LENGTH: SeriesLength = 4;
</script>

<script lang="ts">
  import { SERIES_LENGTHS } from 'rules';
  import RadioTiles from './RadioTiles.svelte';

  /** Null for free play. */
  let { seriesLength = $bindable() }: { seriesLength: SeriesLength | null } = $props();

  const FORMATS = [
    { value: 'free', label: 'Free play' },
    { value: 'series', label: 'Series' },
  ] as const;
  const LENGTHS = SERIES_LENGTHS.map(length => ({ value: length, label: `${length} games` }));

  let format = $state<'free' | 'series'>('series');
  let length = $state<SeriesLength>(PRESELECTED_LENGTH);

  $effect(() => {
    seriesLength = format === 'free' ? null : length;
  });
</script>

<RadioTiles legend="What do you want to play?" name="format" choices={FORMATS} bind:value={format} />
{#if format === 'series'}
  <RadioTiles legend="Length of the series" name="length" choices={LENGTHS} bind:value={length} />
{/if}
<p class="hint">
  {#if format === 'free'}
    As many rematches as you like, with any setups. Your last setup is ready for the next game.
  {:else}
    Within a series, a player's king may not start twice on the same file.
  {/if}
</p>
