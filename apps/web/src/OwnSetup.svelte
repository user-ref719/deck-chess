<script lang="ts">
  import type { Color } from 'rules';
  import type { Snippet } from 'svelte';
  import SetupBoard from './SetupBoard.svelte';
  import type { SetupDraft } from './setupDraft.ts';
  import SetupPocket from './SetupPocket.svelte';

  /** The half board and the pocket. They belong together, but stand in different columns. */
  interface Props {
    label: string;
    /** Next to the label. */
    detail?: string | undefined;
    color: Color;
    draft: SetupDraft;
    barredKingFiles?: readonly number[];
    onchange: (draft: SetupDraft) => void;
    /** Above the own board, on the same files. */
    above?: Snippet;
    /** Next to the board on wide screens, below it on phones. */
    side: Snippet;
  }

  const { label, detail, color, draft, barredKingFiles = [], onchange, above, side }: Props = $props();

  let board: SetupBoard;
  let held = $state<string>();
  let hasSelection = $state(false);
</script>

<div class="column boards">
  {@render above?.()}
  <div class="own">
    <div class="line">
      <h1 class="label">{label}</h1>
      {#if hasSelection}
        <button class="quiet take-back" aria-label="Take the selected piece back" onclick={() => board.takeBackSelected()}>
          Take back
        </button>
      {:else if detail}
        <span class="label">{detail}</span>
      {/if}
    </div>
    <SetupBoard bind:this={board} bind:held bind:hasSelection {color} {draft} {barredKingFiles} {onchange} />
  </div>
</div>
<div class="column side">
  <SetupPocket
    {color}
    {draft}
    {barredKingFiles}
    {held}
    onpickup={(letter, event) => board.pickUp(letter, event)}
    onrelease={() => (held = undefined)}
  />
  {@render side()}
</div>

<style>
  .column {
    display: flex;
    flex-direction: column;
    gap: var(--group-gap);
    min-width: 0;
  }

  /* As high as the button, so that nothing moves when it appears. */
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--touch);
    /* The button would keep the label too far from the board. */
    margin: -8px 0 -4px;
  }

  h1 {
    font-weight: 400;
  }

  .take-back {
    margin-right: -12px;
  }

  /* All parts of both columns follow each other; what comes later has an order of its own. */
  @media (max-width: 800px) {
    .column {
      display: contents;
    }
  }
</style>
