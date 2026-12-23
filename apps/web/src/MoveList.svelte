<script lang="ts">
  import JudgementSign from './analysis/JudgementSign.svelte';
  import type { Judgement } from './analysis/reviewedGame.ts';
  import { moveRows } from './gameText.ts';
  import { centerIn } from './page.ts';

  interface Props {
    sans: readonly string[];
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** What the analysis says about the move that led to each position. */
    judgements?: readonly (Judgement | undefined)[] | undefined;
    onshow: (moveCount: number) => void;
  }

  const { sans, shown, judgements = [], onshow }: Props = $props();

  let list: HTMLElement;

  $effect(() => {
    void shown;
    centerIn(list, list.querySelector('[aria-current]'));
  });
</script>

{#snippet move(san: string, moveCount: number)}
  {const judgement = $derived(judgements[moveCount])}
  <button aria-current={moveCount === shown ? 'step' : undefined} onclick={() => onshow(moveCount)}>
    {san}{#if judgement}<JudgementSign {judgement} />{/if}
  </button>
{/snippet}

<ol bind:this={list} aria-label="Moves">
  {#each moveRows(sans) as { number, white, black } (number)}
    <li>
      <span>{number}</span>
      {@render move(white, 2 * number - 1)}
      {#if black !== undefined}{@render move(black, 2 * number)}{/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    flex: 1 1 0;
    min-height: 128px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 48px 1fr 1fr;
    line-height: var(--move-height);
  }

  span {
    color: var(--label);
    text-align: center;
  }

  button {
    justify-content: start;
    min-height: var(--move-height);
    padding: 0 12px;
    border-radius: 0;
    background: none;
    font-weight: 400;
  }

  button:hover {
    background: var(--raised);
  }

  button[aria-current] {
    background: var(--selected);
    color: var(--on-selected);
    font-weight: 600;
  }

  /* One line that can be scrolled sideways, so that the board stays in view. */
  @media (max-width: 800px) {
    ol {
      display: flex;
      flex: none;
      height: var(--touch);
      min-height: 0;
      overflow: auto hidden;
      scrollbar-width: none;
    }

    li {
      display: flex;
      flex: none;
      line-height: var(--touch);
    }

    span {
      padding-left: 12px;
    }

    button {
      justify-content: center;
      min-height: var(--touch);
      padding: 0 10px;
    }
  }
</style>
