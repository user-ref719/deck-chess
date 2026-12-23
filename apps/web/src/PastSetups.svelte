<script lang="ts">
  import type { Color } from 'rules';
  import type { Snippet } from 'svelte';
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
    /** What can be done with a setup. */
    action: Snippet<[PastSetup]>;
  }

  const { label, setups, color, orientation, place, action }: Props = $props();
</script>

<ol class={place} aria-label={label}>
  {#each setups as setup (setup.gameNumber)}
    <li>
      <div><span>Game {setup.gameNumber}</span>{@render action(setup)}</div>
      <SetupStrip code={setup.code} {color} {orientation} />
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

    display: flex;
    flex: none;
    flex-direction: column;
  }

  li :global(.strip) {
    opacity: 0.6;
  }

  li:first-child {
    --cell-ratio: 1;
  }

  li:first-child :global(.strip) {
    opacity: 1;
  }

  /* Next to the board there is always a setup and not this line. */
  .belowBoard li {
    flex-direction: column-reverse;
  }

  div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: 0.5rem;
    color: var(--dim);
    font-size: 0.85rem;
  }
</style>
