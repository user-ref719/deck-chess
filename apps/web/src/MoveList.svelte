<script lang="ts">
  import JudgementSign from './analysis/JudgementSign.svelte';
  import type { Judgement } from './analysis/reviewedGame.ts';
  import { moveRows } from './gameText.ts';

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

  /** Not scrollIntoView(), which would scroll the page as well. */
  const center = (move: Element): void => {
    const [frame, box] = [list.getBoundingClientRect(), move.getBoundingClientRect()];
    list.scrollBy(
      box.left + box.width / 2 - frame.left - frame.width / 2,
      box.top + box.height / 2 - frame.top - frame.height / 2,
    );
  };

  $effect(() => {
    void shown;
    const move = list.querySelector('[aria-current]');
    if (move) center(move);
    else list.scrollTo(0, 0);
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

  span {
    background: var(--raised);
    color: var(--dim);
    text-align: center;
  }

  button {
    padding: 0 0.8rem;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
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
    ol {
      display: flex;
      flex: none;
      height: 2.75rem;
      min-height: 0;
      overflow: auto hidden;
      scrollbar-width: none;
    }

    li {
      display: flex;
      flex: none;
      line-height: 2.75rem;
    }

    span {
      padding-left: 0.7rem;
      background: none;
    }

    button {
      min-width: 2.75rem;
      padding: 0 0.6rem;
      text-align: center;
    }
  }
</style>
