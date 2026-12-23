<script lang="ts">
  import { type Color, makeSquare, type NormalMove } from 'rules';
  import Board from './Board.svelte';
  import { castlingHints, claimHints, positionConfig } from './boardConfig.ts';
  import { type BoardKey, movesForDrop } from './boardMoves.ts';
  import type { GameSnapshot } from './gameRecord.ts';
  import PromotionChooser from './PromotionChooser.svelte';

  interface Props {
    game: GameSnapshot;
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** Whether the game is going on and has already left the position on the board. */
    isEarlier: boolean;
    /** The colour that is played on this screen; without it both players share the board. */
    player?: Color;
    /** Whether a move may be made now, if the latest position is shown. */
    isActive: boolean;
    /** Whether the player is choosing the move that claims a draw. */
    claiming: boolean;
    onplay: (move: NormalMove) => void;
    onclaim: (nextMove?: NormalMove) => void;
  }

  let { game, shown, isEarlier, player, isActive, claiming = $bindable(), onplay, onclaim }: Props = $props();

  const NO_MOVES: readonly NormalMove[] = [];

  let selected = $state<BoardKey>();
  let promotion = $state.raw<{ square: BoardKey; moves: NormalMove[] }>();
  let board: Board;

  const orientation = $derived(player ?? 'white');
  const moment = $derived(game.moments[shown] ?? { position: game.position, lastMove: undefined });
  const canMove = $derived(isActive && !isEarlier);
  const moves = $derived(canMove ? (claiming ? game.claim.moves : game.legalMoves) : NO_MOVES);
  const position = $derived(positionConfig(moment, { isActive: canMove, moves, player }));
  const hints = $derived(
    claiming ? claimHints(game.position, moves, selected) : castlingHints(game.position, canMove ? selected : undefined),
  );

  /** Whatever the player had begun no longer fits when the game has moved on. */
  const abandonChoices = (): void => {
    claiming = false;
    promotion = undefined;
  };
  $effect.pre(() => {
    void game;
    void isActive;
    void moment;
    abandonChoices();
  });

  const claimDraw = (nextMove?: NormalMove): void => {
    abandonChoices();
    board.reset();
    onclaim(nextMove);
  };

  export const pressClaimButton = (): void => {
    if (game.claim.forPosition) claimDraw();
    else claiming = !claiming;
  };

  const drop = (from: BoardKey, to: BoardKey): void => {
    const candidates = movesForDrop(game.position, moves, from, to);
    const [move] = candidates;
    if (!move) board.reset();
    else if (claiming) claimDraw(move);
    else if (candidates.length > 1) promotion = { square: to, moves: candidates };
    else onplay(move);
  };

  const cancelPromotion = (): void => {
    promotion = undefined;
    board.reset();
  };

  const pressSquare = (pressed: BoardKey, nowSelected: BoardKey | undefined): void => {
    if (claiming && !moves.some(({ from }) => makeSquare(from) === pressed)) claiming = false;
    else selected = nowSelected;
  };

  const cancelClaimOutsideBoard = ({ target }: MouseEvent): void => {
    if (target instanceof Element && !target.closest('.board, [data-claim-draw]')) claiming = false;
  };
</script>

<svelte:document onclick={cancelClaimOutsideBoard} />

<div class={['board', { earlier: isEarlier }]}>
  <Board
    bind:this={board}
    {orientation}
    {position}
    {hints}
    ondrop={drop}
    onpress={pressSquare}
    onselectionchange={square => (selected = square)}
  />
  {#if promotion}
    <PromotionChooser
      square={promotion.square}
      moves={promotion.moves}
      color={game.position.turn}
      {orientation}
      onchoose={onplay}
      oncancel={cancelPromotion}
    />
  {/if}
</div>

<style>
  .board {
    position: relative;
    aspect-ratio: 1;
  }

  .earlier :global(cg-board) {
    filter: grayscale(0.75);
  }

  /* Inside the board, because on phones it is as wide as the screen. */
  .earlier::after {
    position: absolute;
    inset: 0;
    z-index: 5;
    box-shadow: inset 0 0 0 4px var(--earlier);
    content: '';
    pointer-events: none;
  }

  @media (max-width: 800px) {
    .board {
      /* Leaves room for the file letters under the board. */
      margin-bottom: 0.9rem;
    }
  }
</style>
