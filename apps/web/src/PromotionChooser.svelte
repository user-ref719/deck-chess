<script lang="ts">
  import type { Color, NormalMove } from 'rules';
  import type { BoardKey } from './boardMoves.ts';

  interface Props {
    square: BoardKey;
    color: Color;
    orientation: Color;
    moves: readonly NormalMove[];
    onchoose: (move: NormalMove) => void;
    oncancel: () => void;
  }

  const { square, color, orientation, moves, onchoose, oncancel }: Props = $props();

  const file = $derived('abcdefgh'.indexOf(square.charAt(0)));
  const column = $derived(orientation === 'white' ? file : 7 - file);
  const isAtTop = $derived(color === orientation);
</script>

<!-- The cg-wrap class gives the buttons the same piece images as the board. -->
<div class="chooser cg-wrap" role="dialog" aria-label="Promote to">
  <button class="backdrop" aria-label="Cancel promotion" onclick={oncancel}></button>
  {#each moves as move, index (move.promotion)}
    <button
      class="choice"
      aria-label={move.promotion}
      style:left="{column * 12.5}%"
      style:top="{(isAtTop ? index : 7 - index) * 12.5}%"
      onclick={() => onchoose(move)}
    >
      <piece class="{color} {move.promotion}"></piece>
    </button>
  {/each}
</div>

<style>
  .chooser {
    position: absolute;
    inset: 0;
    z-index: 20;
  }

  button {
    position: absolute;
    min-width: 0;
    min-height: 0;
    padding: 0;
  }

  .backdrop {
    inset: 0;
    border-radius: var(--radius-board);
    background: rgb(16 32 27 / 65%);
  }

  .choice {
    width: 12.5%;
    height: 12.5%;
    border-radius: var(--radius-control);
    background: var(--light-square);
  }

  .choice:hover,
  .choice:focus-visible {
    background: var(--king-mark);
  }

  .choice piece {
    width: 100%;
    height: 100%;
  }
</style>
