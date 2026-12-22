<script lang="ts">
  import { charToRole, type Color } from 'rules';
  import { pocketSlots, type SetupDraft } from './setupDraft.ts';

  interface Props {
    color: Color;
    draft: SetupDraft;
    held: string | undefined;
    onpickup: (letter: string, event: PointerEvent) => void;
    onrelease: () => void;
    ontakeback: () => void;
  }

  const { color, draft, held, onpickup, onrelease, ontakeback }: Props = $props();

  const slots = $derived(pocketSlots(draft));
  const heldSlot = $derived(held ? slots.indexOf(held) : -1);
</script>

<!-- The cg-wrap class gives the pieces the same images as on the board. -->
<div class="pocket cg-wrap" role="group" aria-label="Pieces to place">
  {#each slots as letter, index (index)}
    {#if letter}
      <button
        class={{ held: index === heldSlot }}
        aria-label={charToRole(letter)}
        aria-pressed={index === heldSlot}
        onpointerdown={event => (index === heldSlot ? onrelease() : onpickup(letter, event))}
      >
        <piece class="{color} {charToRole(letter)}"></piece>
      </button>
    {:else}
      <button aria-label="Take the selected piece back" onclick={ontakeback}></button>
    {/if}
  {/each}
</div>

<style>
  .pocket {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    /* Leaves room for the file letters under the board. */
    margin-top: 1.4rem;
    border-radius: 4px;
    background: #6b6560;
  }

  button {
    position: relative;
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    /* Without this a finger on a piece would scroll the page instead of dragging the piece. */
    touch-action: none;
  }

  button.held {
    background: rgb(20 85 30 / 70%);
  }

  piece {
    width: 100%;
    height: 100%;
  }
</style>
