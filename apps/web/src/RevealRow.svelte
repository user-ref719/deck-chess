<script lang="ts">
  import { pieceClass } from './pieceClass.ts';
  import type { HiddenRow } from './reveal.ts';

  /** Covers a back rank of the board with cards that turn over one after the other. */
  const { side, pieces }: HiddenRow = $props();
</script>

<!-- The cg-wrap class gives the pieces the same images as on the board. -->
<div class="cg-wrap {side}" aria-hidden="true">
  {#each pieces as letter, index (index)}
    <span class={{ light: (index % 2 === 0) === (side === 'top'), 'king-square': letter.toUpperCase() === 'K' }} style:--index={index}>
      <i></i>
      <piece class={pieceClass(letter)}></piece>
    </span>
  {/each}
</div>

<style>
  div {
    --half: 160ms;

    position: absolute;
    inset: 0 0 auto;
    z-index: 4;
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    overflow: hidden;
    border-radius: var(--radius-board) var(--radius-board) 0 0;
    pointer-events: none;
  }

  .bottom {
    inset: auto 0 0;
    border-radius: 0 0 var(--radius-board) var(--radius-board);
  }

  span {
    --start: calc(var(--index) * 90ms);

    display: grid;
    place-items: center;
    aspect-ratio: 1;
    background: var(--dark-square);
  }

  .light {
    background: var(--light-square);
  }

  i,
  piece {
    grid-area: 1 / 1;
  }

  i {
    width: 72%;
    height: 72%;
    border-radius: 4px;
    background: var(--primary);
    animation: turn-away var(--half) ease-in var(--start) both;
  }

  piece {
    position: static;
    width: 100%;
    height: 100%;
    animation: turn-up var(--half) ease-out calc(var(--start) + var(--half)) both;
  }

  .king-square {
    animation: mark 1ms calc(var(--start) + var(--half)) forwards;
  }

  @keyframes turn-away {
    to {
      transform: scaleX(0);
    }
  }

  @keyframes turn-up {
    from {
      transform: scaleX(0);
    }
  }

  @keyframes mark {
    to {
      background: var(--king-mark);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    div {
      display: none;
    }
  }
</style>
