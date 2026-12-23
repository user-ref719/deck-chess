<script lang="ts">
  import { type Color, makeSquare, type NormalMove } from 'rules';
  import { onMount, untrack } from 'svelte';
  import type { Evaluation } from './analysis/evaluation.ts';
  import EvaluationBar from './analysis/EvaluationBar.svelte';
  import { bestMove } from './analysis/reviewedGame.ts';
  import Board from './Board.svelte';
  import { castlingHints, claimHints, positionConfig, withBestMove, withKingsMarked } from './boardConfig.ts';
  import { type BoardKey, movesForDrop } from './boardMoves.ts';
  import type { GameSnapshot } from './gameRecord.ts';
  import PromotionChooser from './PromotionChooser.svelte';
  import { hiddenRows, isBeingRevealed, REVEAL_MS } from './reveal.ts';
  import RevealRow from './RevealRow.svelte';

  interface Props {
    game: GameSnapshot;
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** Whether the game is going on and has already left the position on the board. */
    isEarlier: boolean;
    /** The colour that is played on this screen; without it both players share the board. */
    player?: Color;
    /** The colour at the bottom. */
    orientation?: Color;
    /** Whether a move may be made now, if the latest position is shown. */
    isActive: boolean;
    /** Whether the player is choosing the move that claims a draw. */
    claiming?: boolean;
    /** Of the position on the board, once somebody may see it: a bar next to the board and the best move on it. */
    evaluation?: Evaluation | 'unknown' | undefined;
    /** When both setups were revealed to this page; undefined if it was opened later. */
    revealedAt?: number | undefined;
    /** Whether the kings' squares stand out in the starting position. */
    marksKings?: boolean;
    onplay: (move: NormalMove) => void;
    onclaim: (nextMove?: NormalMove) => void;
  }

  let {
    game,
    shown,
    isEarlier,
    player,
    orientation = player ?? 'white',
    isActive,
    claiming = $bindable(false),
    evaluation,
    revealedAt,
    marksKings = false,
    onplay,
    onclaim,
  }: Props = $props();

  const NO_MOVES: readonly NormalMove[] = [];

  let selected = $state<BoardKey>();
  let promotion = $state.raw<{ square: BoardKey; moves: NormalMove[] }>();
  let board: Board;
  let isRevealing = $state(untrack(() => isBeingRevealed(revealedAt, Date.now())));

  onMount(() => {
    const timer = setTimeout(() => (isRevealing = false), REVEAL_MS);
    return () => clearTimeout(timer);
  });

  const moment = $derived(game.moments[shown] ?? { position: game.position, lastMove: undefined });
  const canMove = $derived(isActive && !isEarlier);
  const moves = $derived(canMove ? (claiming ? game.claim.moves : game.legalMoves) : NO_MOVES);
  const position = $derived(positionConfig(moment, { isActive: canMove, moves, player }));
  const known = $derived(evaluation === 'unknown' ? undefined : evaluation);
  const best = $derived(bestMove(known));
  const hints = $derived.by(() => {
    if (claiming) return claimHints(game.position, moves, selected);
    const plain = castlingHints(game.position, canMove ? selected : undefined);
    const castlings = marksKings && shown === 0 ? withKingsMarked(plain, moment.position) : plain;
    return best ? withBestMove(castlings, moment.position, best) : castlings;
  });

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

<div class={['board', { earlier: isEarlier, evaluated: evaluation }]}>
  <Board
    bind:this={board}
    {orientation}
    {position}
    {hints}
    ondrop={drop}
    onpress={pressSquare}
    onselectionchange={square => (selected = square)}
  />
  {#if isRevealing && game.sans.length === 0}
    {#each hiddenRows(moment.position, orientation, player) as row (row.side)}<RevealRow {...row} />{/each}
  {/if}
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
  {#if evaluation}
    <div class="evaluation"><EvaluationBar score={known?.score} {orientation} /></div>
  {/if}
</div>

<style>
  /* Chessground needs whole squares; whatever lies on top of the board has to be as wide as it. */
  .board {
    position: relative;
    width: round(down, 100%, 8px);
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
    border: 4px solid var(--earlier);
    border-radius: var(--radius-board);
    content: '';
    pointer-events: none;
  }

  /* In the gap between the board and the column next to it. */
  .evaluation {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(100% + 4px);
    display: grid;
    width: 30px;
  }

  @media (max-width: 800px) {
    .board {
      /* Leaves room for the file letters under the board. */
      margin: 0 auto 20px;
    }

    /* There is no gap, so the board gives a little of its width. */
    .evaluated {
      width: round(down, 100% - 36px, 8px);
      margin-left: 0;
    }
  }
</style>
