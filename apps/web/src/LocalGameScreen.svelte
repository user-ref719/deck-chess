<script lang="ts">
  import { colorOf, type NormalMove, type Outcome, otherPlayer, type PlayerNumber } from 'rules';
  import { flushSync, type Snippet } from 'svelte';
  import GameAnalysis from './analysis/GameAnalysis.svelte';
  import type { ShownAnalyses } from './analysis/gameAnalyses.svelte.ts';
  import { reviewedPosition } from './analysis/gameAnalyses.ts';
  import GameBoard from './GameBoard.svelte';
  import LocalGamePanel from './LocalGamePanel.svelte';
  import { LOCAL_NAMES, type LocalGame } from './localPlay.ts';
  import MovesPanel from './MovesPanel.svelte';
  import { browsingCues, moveCues, type Sounds } from './soundCues.ts';

  interface Props {
    game: LocalGame;
    sounds: Sounds;
    isSeries: boolean;
    onfinish: (outcome: Outcome) => void;
    onleave: (player: PlayerNumber) => void;
    analyses: ShownAnalyses;
    /** Identifies the game once it is over. */
    pgn: string | undefined;
    /** Shown instead of the buttons of the game when it is over; it gets the analysis to show it as well. */
    result: Snippet<[Snippet]>;
  }

  const { game, sounds, isSeries, onfinish, onleave, analyses, pgn, result }: Props = $props();

  const record = $derived(game.record);
  const names = $derived({ white: LOCAL_NAMES[game.white], black: LOCAL_NAMES[otherPlayer(game.white)] });

  let snapshot = $derived(record.snapshot());
  // Of its own, so that only a new move brings the board back to the latest position, and not every new snapshot.
  const moveCount = $derived(snapshot.sans.length);
  let shown = $derived(moveCount);
  const isEarlier = $derived(!game.outcome && shown < moveCount);
  const reviewed = $derived(reviewedPosition(analyses.view, pgn, shown));
  let claiming = $state(false);
  let board: GameBoard;

  const play = (move: NormalMove): void => {
    record.play(move);
    snapshot = record.snapshot();
    sounds.play(moveCues(snapshot));
    if (snapshot.end) onfinish(snapshot.end);
  };

  const claimDraw = (nextMove?: NormalMove): void => {
    record.claimDraw(nextMove);
    snapshot = record.snapshot();
    if (snapshot.end) onfinish(snapshot.end);
  };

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
    <GameAnalysis {analyses} {pgn} sans={snapshot.sans} judgements={reviewed.judgements} {shown} side="white" onshow={show} />
  {/if}
{/snippet}

<main class="board-screen">
  <GameBoard
    bind:this={board}
    bind:claiming
    game={snapshot}
    {shown}
    {isEarlier}
    isActive={!game.outcome}
    evaluation={reviewed.evaluation}
    onplay={play}
    onclaim={claimDraw}
  />
  <div class="side">
    <p class="players">
      {#each [0, 1] as const as player (player)}
        <span>{LOCAL_NAMES[player]}: {colorOf(player, game.white)}</span>
      {/each}
    </p>
    {#if game.outcome}
      {@render result(analysis)}
    {:else}
      <LocalGamePanel
        {snapshot}
        {names}
        {claiming}
        {isSeries}
        onclaim={pressClaimButton}
        {onfinish}
        {onleave}
      />
    {/if}
    <div class="moves"><MovesPanel sans={snapshot.sans} {shown} {isEarlier} judgements={reviewed.judgements} onshow={show} /></div>
  </div>
</main>

<style>
  .side {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .players {
    display: flex;
    justify-content: space-between;
    margin: 0;
    padding: 0 1rem;
    color: var(--dim);
  }

  .moves {
    display: flex;
    flex: 1;
  }

  /* The board and the buttons for browsing belong together. */
  @media (max-width: 800px) {
    .moves {
      order: -1;
    }
  }
</style>
