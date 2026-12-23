<script lang="ts" module>
  import type { Snippet } from 'svelte';

  /** What the buttons next to the board need to know about it. */
  export interface ClaimButton {
    /** Whether the move that claims a draw is being chosen. */
    claiming: boolean;
    press: () => void;
  }
</script>

<script lang="ts">
  import { type Color, colorOf, type NormalMove } from 'rules';
  import { flushSync } from 'svelte';
  import GameAnalysis from './analysis/GameAnalysis.svelte';
  import type { ShownAnalyses } from './analysis/gameAnalyses.svelte.ts';
  import { reviewedPosition } from './analysis/gameAnalyses.ts';
  import GameBoard from './GameBoard.svelte';
  import MovesPanel from './MovesPanel.svelte';
  import type { OfflineGame } from './offlinePlay.ts';
  import type { PlayerNames } from './seriesText.ts';
  import { browsingCues, type Sounds } from './soundCues.ts';

  interface Props {
    game: OfflineGame;
    names: PlayerNames;
    /** The colour of the only person at the screen; without it two people share the board. */
    player: Color | undefined;
    sounds: Sounds;
    onplay: (move: NormalMove) => void;
    onclaim: (nextMove?: NormalMove) => void;
    analyses: ShownAnalyses;
    /** Identifies the game once it is over. */
    pgn: string | undefined;
    /** The buttons of the running game. */
    controls: Snippet<[ClaimButton]>;
    /** Shown instead of the buttons when the game is over; it gets the analysis to show it as well. */
    result: Snippet<[Snippet]>;
  }

  const { game, names, player, sounds, onplay, onclaim, analyses, pgn, controls, result }: Props = $props();

  const snapshot = $derived(game.snapshot);
  // Of its own, so that only a new move brings the board back to the latest position, and not every new snapshot.
  const moveCount = $derived(snapshot.sans.length);
  let shown = $derived(moveCount);
  const isEarlier = $derived(!game.outcome && shown < moveCount);
  const reviewed = $derived(reviewedPosition(analyses.view, pgn, shown));
  const isActive = $derived(!game.outcome && (player === undefined || player === snapshot.position.turn));
  let claiming = $state(false);
  let board: GameBoard;

  const show = (next: number): void => {
    if (next === shown) return;
    shown = next;
    sounds.play(browsingCues(snapshot.sans, next));
  };

  const pressClaimButton = (): void => {
    shown = moveCount;
    flushSync();
    board.pressClaimButton();
  };
</script>

{#snippet analysis()}
  {#if pgn}
    <GameAnalysis
      {analyses}
      {pgn}
      sans={snapshot.sans}
      judgements={reviewed.judgements}
      {shown}
      side={player ?? 'white'}
      onshow={show}
    />
  {/if}
{/snippet}

<main class="board-screen">
  <GameBoard
    bind:this={board}
    bind:claiming
    game={snapshot}
    {shown}
    {isEarlier}
    {...player && { player }}
    {isActive}
    evaluation={reviewed.evaluation}
    revealedAt={game.revealedAt}
    marksKings={!game.outcome && moveCount === 0}
    {onplay}
    {onclaim}
  />
  <div class="side">
    <p class="players">
      {#each [0, 1] as const as number (number)}
        <span>{names[number]}: {colorOf(number, game.white)}</span>
      {/each}
    </p>
    {#if game.outcome}
      {@render result(analysis)}
    {:else}
      {@render controls({ claiming, press: pressClaimButton })}
    {/if}
    <div class="moves"><MovesPanel sans={snapshot.sans} {shown} {isEarlier} judgements={reviewed.judgements} onshow={show} /></div>
  </div>
</main>

<style>
  .side {
    display: flex;
    flex-direction: column;
    gap: var(--button-gap);
    min-width: 0;
  }

  .players {
    display: flex;
    flex-wrap: wrap;
    column-gap: 16px;
    justify-content: space-between;
    color: var(--text-2);
  }

  .moves {
    display: flex;
    flex: 1;
  }

  /* The board and the buttons for browsing belong together. */
  @media (max-width: 800px) {
    .players {
      padding: 0 var(--page-margin);
    }

    .moves {
      order: -1;
    }
  }
</style>
