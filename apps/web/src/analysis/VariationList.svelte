<script lang="ts">
  import { centerIn } from '../page.ts';
  import { moveListParts, type Node, type VariationsView } from './variations.ts';

  const { view, onshow }: { view: VariationsView; onshow: (node: Node) => void } = $props();

  let list: HTMLElement;
  const parts = $derived(moveListParts(view.start));
  const shownNode = $derived(view.line[view.shown]);

  $effect(() => {
    void shownNode;
    centerIn(list, list.querySelector('[aria-current]'));
  });
</script>

<div class="list" bind:this={list} role="group" aria-label="Moves">
  {#each parts as part, index (index)}
    {#if part.kind === 'move'}
      <button aria-current={part.node === shownNode ? 'step' : undefined} onclick={() => onshow(part.node)}>
        {#if part.number}<span>{part.number}</span>{/if}{part.san}
      </button>
    {:else}
      <span class={part.kind}>{part.kind === 'open' ? '(' : ')'}</span>
    {/if}
  {:else}
    <p class="note">Move the pieces of both sides.</p>
  {/each}
</div>

<style>
  .list {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-content: start;
    align-items: center;
    min-height: 96px;
    padding: 6px 8px;
    overflow-y: auto;
  }

  p {
    padding: 4px 8px;
  }

  span {
    color: var(--label);
  }

  button {
    min-width: 0;
    min-height: var(--move-height);
    padding: 0 6px;
    background: none;
    font-weight: 400;
  }

  button span {
    margin-right: 4px;
  }

  button:hover {
    background: var(--raised);
  }

  button[aria-current],
  button[aria-current] span {
    background: var(--selected);
    color: var(--on-selected);
  }

  /* One line that can be scrolled sideways, so that the board stays in view. */
  @media (max-width: 800px) {
    .list {
      flex: none;
      flex-wrap: nowrap;
      height: var(--touch);
      min-height: 0;
      padding: 0 8px;
      overflow: auto hidden;
      scrollbar-width: none;
    }

    button {
      flex: none;
      min-width: var(--touch);
      min-height: var(--touch);
      padding: 0 8px;
    }
  }
</style>
