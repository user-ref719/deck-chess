<script lang="ts">
  import type { Color } from 'rules';
  import type { PastSetup } from './setupContext.ts';
  import SetupStrip from './SetupStrip.svelte';

  interface Props {
    label: string;
    /** The latest one first. */
    setups: readonly PastSetup[];
    /** The colour of the pieces. */
    color: Color;
    orientation: Color;
    /** The latest setup is always the one next to the board. */
    place: 'aboveBoard' | 'belowBoard';
  }

  const { label, setups, color, orientation, place }: Props = $props();
</script>

<ol class={place} aria-label={label}>
  {#each setups as { gameNumber, code } (gameNumber)}
    <li>
      <span class="number" aria-label="Game {gameNumber}">{gameNumber}</span>
      <SetupStrip {code} {color} {orientation} />
    </li>
  {/each}
</ol>

<style>
  /* As wide as the board, so that every piece stands above or below its file. */
  ol {
    display: flex;
    flex-direction: column;
    gap: 2px;
    /* Room for the six older setups of a long series; free play may have more, which can be scrolled to. */
    max-height: calc(var(--board-size) * 0.56);
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    scrollbar-width: none;
  }

  .aboveBoard {
    flex-direction: column-reverse;
  }

  li {
    --cell-ratio: 1.9;

    position: relative;
    flex: none;
    opacity: 0.6;
  }

  li:first-child {
    --cell-ratio: 1;

    opacity: 1;
  }

  .number {
    position: absolute;
    top: 1px;
    left: 3px;
    z-index: 3;
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    line-height: 1.2;
    text-shadow: 0 0 3px #000, 0 0 3px #000;
  }
</style>
