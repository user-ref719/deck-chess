<script lang="ts">
  import { moveRows } from './gameText.ts';

  const { sans }: { sans: readonly string[] } = $props();

  let list: HTMLElement;

  $effect(() => {
    if (sans.length > 0) list.scrollTop = list.scrollHeight;
  });
</script>

<ol bind:this={list} aria-label="Moves">
  {#each moveRows(sans) as row (row.number)}
    <li>
      <span class="number">{row.number}</span>
      <span>{row.white}</span>
      <span>{row.black ?? ''}</span>
    </li>
  {/each}
</ol>

<style>
  ol {
    flex: 1 1 0;
    min-height: 8rem;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 3rem 1fr 1fr;
    line-height: 1.9;
  }

  .number {
    margin-right: 0.8rem;
    background: var(--raised);
    color: var(--dim);
    text-align: center;
  }
</style>
