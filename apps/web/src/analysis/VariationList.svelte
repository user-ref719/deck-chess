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
    <p>Move the pieces of both sides.</p>
  {/each}
</div>

<style>
  .list {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    align-content: start;
    align-items: center;
    min-height: 6rem;
    padding: 0.3rem 0.5rem;
    overflow-y: auto;
  }

  p {
    margin: 0.3rem 0.5rem;
    color: var(--dim);
  }

  span {
    color: var(--dim);
  }

  button {
    padding: 0.2rem 0.4rem;
    border: 0;
    border-radius: 3px;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }

  button span {
    margin-right: 0.25rem;
  }

  button:hover {
    background: var(--raised);
  }

  button[aria-current] {
    background: rgb(54 146 231 / 35%);
    color: #fff;
  }

  /* One line that can be scrolled sideways, so that the board stays in view. */
  @media (max-width: 800px) {
    .list {
      flex: none;
      flex-wrap: nowrap;
      height: 2.75rem;
      min-height: 0;
      padding: 0 0.5rem;
      overflow: auto hidden;
      scrollbar-width: none;
    }

    button {
      flex: none;
      min-width: 2.75rem;
      height: 100%;
      padding: 0 0.5rem;
    }
  }
</style>
