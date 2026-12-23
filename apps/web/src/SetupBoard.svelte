<script lang="ts">
  import { Chessground } from '@lichess-org/chessground';
  import type { Api } from '@lichess-org/chessground/api';
  import { charToRole, type Color, roleToChar } from 'rules';
  import { onMount } from 'svelte';
  import { backRankFile, backRankSquare, setupBoardConfig, squareHints } from './setupBoardConfig.ts';
  import { isKingOn, keepPieces, placePiece, type SetupDraft, swapSquares } from './setupDraft.ts';

  interface Props {
    color: Color;
    draft: SetupDraft;
    barredKingFiles: readonly number[];
    onchange: (draft: SetupDraft) => void;
    /** The pocket piece that the next pressed square receives. */
    held: string | undefined;
    /** Whether a piece on the board is selected, which can then be taken back. */
    hasSelection: boolean;
  }

  let {
    color,
    draft,
    barredKingFiles,
    onchange,
    held = $bindable(),
    hasSelection = $bindable(),
  }: Props = $props();

  let element: HTMLElement;
  let api = $state.raw<Api>();

  const showDraft = (): void => {
    api?.cancelMove();
    api?.set(setupBoardConfig(draft, color, barredKingFiles));
    hasSelection = false;
  };

  /** Also redraws an unchanged draft, because Chessground has already moved the piece on its own board. */
  const change = (next: SetupDraft): void => {
    held = undefined;
    onchange(next);
    showDraft();
  };

  const place = (letter: string, square: string): void => {
    const file = backRankFile(color, square);
    const next = file === undefined ? draft : placePiece(draft, letter, file);
    change(isKingOn(next, barredKingFiles) ? draft : next);
  };

  const swap = (from: string, to: string): void => {
    const fromFile = backRankFile(color, from);
    const toFile = backRankFile(color, to);
    if (fromFile !== undefined && toFile !== undefined) change(swapSquares(draft, fromFile, toFile));
  };

  export const takeBackSelected = (): void => {
    const selected = api?.state.selected;
    if (selected) change(keepPieces(draft, file => backRankSquare(color, file) !== selected));
  };

  export const pickUp = (letter: string, event: PointerEvent): void => {
    const role = charToRole(letter);
    if (!role || !api) return;
    api.selectSquare(null);
    held = letter;
    api.dragNewPiece({ role, color }, event, true);
  };

  const pressElsewhere = ({ target }: PointerEvent): void => {
    if (target instanceof Element && target.closest('cg-board, .pocket, .take-back')) return;
    held = undefined;
    api?.selectSquare(null);
  };

  onMount(() => {
    const board = Chessground(element, {
      autoCastle: false,
      highlight: { lastMove: false },
      premovable: { enabled: false },
      drawable: { enabled: false },
      draggable: { deleteOnDropOff: true },
      movable: {
        free: false,
        events: {
          after: swap,
          afterNewPiece: (role, square) => place(roleToChar(role).toUpperCase(), square),
        },
      },
      events: {
        select: square => {
          if (held) place(held, square);
        },
        change: () => {
          // Moves and drops have their own events and set lastMove; only a piece dragged off the board does not.
          if (board.state.lastMove?.length) return;
          change(keepPieces(draft, file => board.state.pieces.has(backRankSquare(color, file))));
        },
      },
    });
    api = board;
    // Chessground reports neither every selection nor its end. It listens on the document as well and was
    // registered first, so its state is up to date here.
    const reportSelection = (): void => {
      hasSelection = board.state.selected !== undefined;
    };
    const releaseEvents = ['mouseup', 'touchend', 'click'] as const;
    for (const name of releaseEvents) document.addEventListener(name, reportSelection);
    return () => {
      for (const name of releaseEvents) document.removeEventListener(name, reportSelection);
      board.destroy();
    };
  });

  $effect(showDraft);
  $effect(() => api?.set(squareHints(draft, color, held, barredKingFiles)));
</script>

<svelte:document onpointerdown={pressElsewhere} />

<div class="rows on-files">
  <div class="whole cg-wrap" bind:this={element}></div>
  <!-- Keeps the pawns from being picked up. -->
  <div class="pawns"></div>
</div>

<style>
  /* Shows only the pawns and the back rank, but does not cut off a piece that is dragged past the other edges. */
  .rows {
    position: relative;
    z-index: 1;
    aspect-ratio: 4;
    /* Leaves room for the file letters. */
    margin-bottom: 20px;
    clip-path: inset(0 -100vw -100vh round var(--radius-board));
  }

  .whole {
    position: absolute;
    bottom: 0;
    width: 100%;
    height: 400%;
  }

  .pawns {
    position: absolute;
    inset: 0 0 50%;
  }
</style>
