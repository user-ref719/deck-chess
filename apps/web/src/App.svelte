<script lang="ts">
  import { makeSquare, type NormalMove } from 'rules';
  import Board from './Board.svelte';
  import { castlingHints, claimHints, positionConfig } from './boardConfig.ts';
  import { type BoardKey, movesForDrop } from './boardMoves.ts';
  import GamePanel from './GamePanel.svelte';
  import { LocalGame } from './localGame.ts';
  import PromotionChooser from './PromotionChooser.svelte';

  let localGame = LocalGame.withRandomSetups();
  let game = $state.raw(localGame.snapshot());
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

  const startNewGame = (): void => {
    localGame = LocalGame.withRandomSetups();
    refresh();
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

<main>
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
  <GamePanel {game} {claiming} onclaim={pressClaimButton} onnewgame={startNewGame} />
</main>

<footer>
  Deck Chess is free software under the GPL (<a href="https://github.com/user-ref719/deck-chess">source code</a>).
  Board: <a href="https://github.com/lichess-org/chessground">Chessground</a> by Lichess, GPL-3.0-or-later.
  Pieces: cburnett by Colin M.L. Burnett, GPL-2.0-or-later.
</footer>

<style>
  main {
    --board-size: min(100vh - 7rem, 100vw - 24rem);

    display: grid;
    grid-template-columns: var(--board-size) 19rem;
    grid-template-rows: var(--board-size);
    gap: 1.5rem;
    justify-content: center;
    padding: 1.5rem 1.5rem 0;
  }

  .board {
    position: relative;
  }

  footer {
    padding: 1.2rem;
    color: var(--dim);
    font-size: 0.8rem;
    text-align: center;
  }

  @media (max-width: 800px) {
    main {
      --board-size: 100vw;

      grid-template-columns: 100vw;
      grid-template-rows: var(--board-size) auto;
      gap: 0.5rem;
      padding: 0;
      /* Chessground's file letters reach a little past the board. */
      overflow-x: clip;
    }
  }
</style>
