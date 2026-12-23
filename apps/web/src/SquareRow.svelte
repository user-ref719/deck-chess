<script lang="ts">
  import { charToRole } from 'rules';

  /** A drawn row of eight squares, not a board: it cannot be played on. */
  interface Props {
    /** From left to right, as in a FEN: capital letters are white pieces. Empty squares are missing, a hidden piece is a card. */
    squares: readonly (string | undefined)[];
    isFirstLight: boolean;
  }

  const { squares, isFirstLight }: Props = $props();

  const pieceClass = (letter: string): string =>
    `${letter === letter.toUpperCase() ? 'white' : 'black'} ${charToRole(letter)}`;
</script>

<!-- The cg-wrap class gives the pieces the same images as on the board. -->
<span class="row cg-wrap">
  {#each squares as square, index (index)}
    <span class={['square', { light: (index % 2 === 0) === isFirstLight, 'king-square': square?.toUpperCase() === 'K' }]}>
      {#if square === 'card'}
        <span class="card"></span>
      {:else if square}
        <piece class={pieceClass(square)}></piece>
      {/if}
    </span>
  {/each}
</span>

<style>
  .row {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
  }

  .square {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    background: var(--dark-square);
  }

  .light {
    background: var(--light-square);
  }

  :global(.marks-king) .king-square {
    background: var(--king-mark);
  }

  .card {
    width: 72%;
    height: 72%;
    border-radius: 4px;
    background: var(--primary);
  }

  piece {
    width: 100%;
    height: 100%;
  }
</style>
