<script lang="ts">
  import { makeSquare, type NormalMove } from 'rules';
  import Board from './Board.svelte';
  import { castlingHints, claimHints, positionConfig } from './boardConfig.ts';
  import { type BoardKey, movesForDrop } from './boardMoves.ts';
  import GamePanel from './GamePanel.svelte';
  import type { LocalGame } from './localGame.ts';
  import PromotionChooser from './PromotionChooser.svelte';

  const { localGame, onnewgame }: { localGame: LocalGame; onnewgame: () => void } = $props();

  let game = $derived(localGame.snapshot());
  let selected = $state<BoardKey>();
  let claiming = $state(false);
  let promotion = $state.raw<{ square: BoardKey; moves: NormalMove[] }>();
  let board: Board;

  const moves = $derived(claiming ? game.claim.moves : game.legalMoves);
  const position = $derived(positionConfig(game, moves));
  const hints = $derived(
    claiming ? claimHints(game.position, moves, selected) : castlingHints(game.position, selected),
  );

  const refresh = (): void => {
    claiming = false;
    promotion = undefined;
    game = localGame.snapshot();
  };

  const play = (move: NormalMove): void => {
    localGame.play(move);
    refresh();
  };

  const claimDraw = (nextMove?: NormalMove): void => {
    localGame.claimDraw(nextMove);
    refresh();
  };

  const pressClaimButton = (): void => {
    if (game.claim.forPosition) claimDraw();
    else claiming = !claiming;
  };

  const drop = (from: BoardKey, to: BoardKey): void => {
    const candidates = movesForDrop(game.position, moves, from, to);
    const [move] = candidates;
    if (!move) board.reset();
    else if (claiming) claimDraw(move);
    else if (candidates.length > 1) promotion = { square: to, moves: candidates };
    else play(move);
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

<div class="board">
  <Board
    bind:this={board}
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
      onchoose={play}
      oncancel={cancelPromotion}
    />
  {/if}
</div>
<GamePanel {game} {claiming} onclaim={pressClaimButton} {onnewgame} />

<style>
  .board {
    position: relative;
    aspect-ratio: 1;
  }

  @media (max-width: 800px) {
    .board {
      /* Leaves room for the file letters under the board. */
      margin-bottom: 0.9rem;
    }
  }
</style>
