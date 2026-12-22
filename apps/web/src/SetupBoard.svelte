<script lang="ts">
  import { Chessground } from '@lichess-org/chessground';
  import type { Api } from '@lichess-org/chessground/api';
  import { charToRole, type Color, roleToChar } from 'rules';
  import { onMount } from 'svelte';
  import { backRankFile, backRankSquare, setupBoardConfig, squareHints } from './setupBoardConfig.ts';
  import { isKingOn, keepPieces, placePiece, type SetupDraft, swapSquares } from './setupDraft.ts';
  import SetupPocket from './SetupPocket.svelte';

  interface Props {
    color: Color;
    draft: SetupDraft;
    barredKingFiles: readonly number[];
    onchange: (draft: SetupDraft) => void;
  }

  const { color, draft, barredKingFiles, onchange }: Props = $props();

  let element: HTMLElement;
  let api = $state.raw<Api>();
  /** The pocket piece that the next pressed square receives. */
  let held = $state<string>();

  const showDraft = (): void => {
    api?.cancelMove();
    api?.set(setupBoardConfig(draft, color, barredKingFiles));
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

  const takeBackSelected = (): void => {
    const selected = api?.state.selected;
    if (selected) change(keepPieces(draft, file => backRankSquare(color, file) !== selected));
  };

  const pickUp = (letter: string, event: PointerEvent): void => {
    const role = charToRole(letter);
    if (!role || !api) return;
    api.selectSquare(null);
    held = letter;
    api.dragNewPiece({ role, color }, event, true);
  };

  const pressElsewhere = ({ target }: PointerEvent): void => {
    if (target instanceof Element && target.closest('cg-board, .pocket')) return;
    held = undefined;
    api?.selectSquare(null);
  };

  onMount(() => {
    const board = Chessground(element, {
      orientation: color,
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
    return () => board.destroy();
  });

  $effect(showDraft);
  $effect(() => api?.set(squareHints(color, held, barredKingFiles)));
</script>

<svelte:document onpointerdown={pressElsewhere} />

<div>
  <div class="half">
    <div class="whole cg-wrap" bind:this={element}></div>
    <!-- Keeps the pawns from being picked up. -->
    <div class="pawns"></div>
  </div>
  <SetupPocket
    {color}
    {draft}
    {held}
    onpickup={pickUp}
    onrelease={() => (held = undefined)}
    ontakeback={takeBackSelected}
  />
</div>

<style>
  /* Cuts off the opponent's half of the board, but not a piece that is dragged past the other edges. */
  .half {
    position: relative;
    z-index: 1;
    aspect-ratio: 2;
    clip-path: inset(0 -100vw -100vh);
  }

  .whole {
    position: absolute;
    bottom: 0;
    width: 100%;
    height: 200%;
  }

  .pawns {
    position: absolute;
    inset: 0 0 25%;
  }
</style>
