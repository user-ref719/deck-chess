<script lang="ts">
  import SquareRow from './SquareRow.svelte';

  interface Props {
    /** White's back rank before and after castling, from the a-file to the h-file, with dots for empty squares. */
    before: string;
    after: string;
    text: string;
  }

  const { before, after, text }: Props = $props();

  const PAWNS = Array<string>(8).fill('P');
  const squaresOf = (rank: string): (string | undefined)[] => [...rank].map(letter => (letter === '.' ? undefined : letter));
</script>

<figure>
  <div class="boards" aria-hidden="true">
    {#each [before, after] as rank, index (index)}
      {#if index === 1}<span class="arrow">→</span>{/if}
      <div class="board marks-king">
        <SquareRow squares={PAWNS} isFirstLight />
        <SquareRow squares={squaresOf(rank)} isFirstLight={false} />
      </div>
    {/each}
  </div>
  <figcaption class="note">{text}</figcaption>
</figure>

<style>
  figure {
    display: grid;
    gap: 6px;
    margin: 0;
  }

  .boards {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 8px;
    align-items: center;
  }

  .board {
    overflow: hidden;
    border-radius: var(--radius-board);
  }

  @media (max-width: 480px) {
    .boards {
      grid-template-columns: 1fr;
      justify-items: center;
    }

    .board {
      width: 100%;
    }

    .arrow {
      line-height: 1;
      transform: rotate(90deg);
    }
  }
</style>
