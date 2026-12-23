<script lang="ts">
  import type { SeriesLength } from 'rules';
  import FormatChooser, { PRESELECTED_LENGTH } from '../FormatChooser.svelte';
  import RadioTiles from '../RadioTiles.svelte';
  import { type Level, LEVEL_NAMES, LEVELS } from './levels.ts';

  interface Props {
    firstLevel: Level;
    onstart: (level: Level, seriesLength: SeriesLength | null) => void;
  }

  const { firstLevel, onstart }: Props = $props();

  const CHOICES = LEVELS.map(level => ({ value: level, label: `${level} · ${LEVEL_NAMES[level]}` }));

  let level = $derived(firstLevel);
  let seriesLength = $state<SeriesLength | null>(PRESELECTED_LENGTH);

  const start = (event: SubmitEvent): void => {
    event.preventDefault();
    onstart(level, seriesLength);
  };
</script>

<main class="card panel">
  <form onsubmit={start}>
    <h1>Play against the computer</h1>
    <RadioTiles legend="Level" name="level" choices={CHOICES} bind:value={level} />
    <FormatChooser bind:seriesLength />
    <button class="active">Start</button>
    <p class="hint">There are no clocks. The match stays in this browser, so you can close the page and go on later.</p>
  </form>
</main>

<style>
  form {
    display: grid;
    gap: 1.1rem;
  }
</style>
