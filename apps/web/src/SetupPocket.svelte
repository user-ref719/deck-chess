<script lang="ts">
  import { charToRole, type Color } from 'rules';
  import { pocketPieces, type SetupDraft } from './setupDraft.ts';
  import { lastPieceText } from './setupText.ts';

  interface Props {
    color: Color;
    draft: SetupDraft;
    barredKingFiles: readonly number[];
    held: string | undefined;
    onpickup: (letter: string, event: PointerEvent) => void;
    onrelease: () => void;
  }

  const { color, draft, barredKingFiles, held, onpickup, onrelease }: Props = $props();

  /** More pieces stand in two rows, because they would not fit next to each other. */
  const LONGEST_ROW = 5;

  const pieces = $derived(pocketPieces(draft));
  const heldIndex = $derived(held ? pieces.indexOf(held) : -1);
  const text = $derived(lastPieceText(pieces, barredKingFiles));
</script>

{#if pieces.length > 0}
  <div class="panel pocket" role="group" aria-label="Pieces to place">
    <!-- The cg-wrap class gives the pieces the same images as on the board. -->
    <div class="pieces cg-wrap" style:--columns={pieces.length > LONGEST_ROW ? 4 : pieces.length}>
      {#each pieces as letter, index (index)}
        <button
          class={{ held: index === heldIndex }}
          aria-label={charToRole(letter)}
          aria-pressed={index === heldIndex}
          onpointerdown={event => (index === heldIndex ? onrelease() : onpickup(letter, event))}
        >
          <piece class="{color} {charToRole(letter)}"></piece>
        </button>
      {/each}
    </div>
    {#if text}<p>{text}</p>{/if}
  </div>
{/if}

<style>
  .pocket {
    flex-direction: row;
    align-items: center;
    justify-content: center;
    padding: 10px 14px;
  }

  .pieces {
    display: grid;
    flex: none;
    grid-template-columns: repeat(var(--columns), 52px);
    gap: 6px;
  }

  button {
    position: relative;
    width: 52px;
    min-height: 0;
    height: 52px;
    padding: 0;
    border-radius: var(--radius-board);
    background: var(--light-square);
    /* Without this a finger on a piece would scroll the page instead of dragging the piece. */
    touch-action: none;
  }

  button:hover {
    background: var(--light-square);
  }

  button.held {
    outline: 3px solid var(--king-mark);
    outline-offset: 0;
    background: var(--king-mark);
  }

  piece {
    width: 100%;
    height: 100%;
  }

  p {
    flex: 1;
    font-size: var(--size-option);
    line-height: 1.35;
  }
</style>
