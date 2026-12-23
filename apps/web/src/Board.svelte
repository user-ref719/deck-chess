<script lang="ts">
  import { Chessground } from '@lichess-org/chessground';
  import type { Api } from '@lichess-org/chessground/api';
  import type { Config } from '@lichess-org/chessground/config';
  import type { Color } from 'rules';
  import { onMount } from 'svelte';
  import type { BoardKey } from './boardMoves.ts';

  interface Props {
    orientation: Color;
    position: Config;
    hints: Config;
    ondrop: (from: BoardKey, to: BoardKey) => void;
    /** A square was pressed without making a move; `selected` is the piece selected now, if any. */
    onpress: (pressed: BoardKey, selected: BoardKey | undefined) => void;
    onselectionchange: (selected: BoardKey | undefined) => void;
  }

  const { orientation, position, hints, ondrop, onpress, onselectionchange }: Props = $props();

  let element: HTMLElement;
  let api = $state.raw<Api>();

  // Chessground also knows a square "a0" for pieces that are not on the board; it is never used here.
  const selection = (): BoardKey | undefined => api?.state.selected as BoardKey | undefined;

  // Chessground forgets the destinations when a move is dropped, until the next position is shown.
  const isDropPending = (): boolean => api?.state.movable.dests === undefined;

  const showPosition = (config: Config): void => {
    api?.selectSquare(null);
    api?.set(config);
    onselectionchange(undefined);
  };

  /** Puts the pieces back after a move that was dropped on the board but not played. */
  export const reset = (): void => showPosition(position);

  onMount(() => {
    api = Chessground(element, {
      orientation,
      autoCastle: false,
      premovable: { enabled: false },
      movable: {
        free: false,
        events: { after: (from, to) => ondrop(from as BoardKey, to as BoardKey) },
      },
      events: {
        select: key => {
          if (!isDropPending()) onpress(key as BoardKey, selection());
        },
      },
    });
    // Chessground does not report that releasing the button on the selected piece deselects it.
    // It listens on the document as well and was registered first, so its state is up to date here.
    const reportSelection = (): void => onselectionchange(selection());
    const releaseEvents = ['mouseup', 'touchend'] as const;
    for (const name of releaseEvents) document.addEventListener(name, reportSelection);
    return () => {
      for (const name of releaseEvents) document.removeEventListener(name, reportSelection);
      api?.destroy();
    };
  });

  $effect(() => api?.set({ orientation }));
  $effect(() => showPosition(position));
  $effect(() => api?.set(hints));
</script>

<div class="cg-wrap" bind:this={element}></div>

<style>
  div {
    width: 100%;
    height: 100%;
  }
</style>
