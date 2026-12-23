<script lang="ts">
  import { colorOf, type NormalMove, type Outcome, otherPlayer, type PlayerNumber } from 'rules';
  import { flushSync, type Snippet } from 'svelte';
  import GameBoard from './GameBoard.svelte';
  import LocalGamePanel from './LocalGamePanel.svelte';
  import { LOCAL_NAMES, type LocalGame } from './localPlay.ts';
  import MovesPanel from './MovesPanel.svelte';
  import { moveCues, type Sounds } from './soundCues.ts';

  interface Props {
    game: LocalGame;
    sounds: Sounds;
    isSeries: boolean;
    onfinish: (outcome: Outcome) => void;
    onleave: (player: PlayerNumber) => void;
    /** Shown instead of the buttons of the game when it is over. */
    result: Snippet;
  }

  const { game, sounds, isSeries, onfinish, onleave, result }: Props = $props();

  const record = $derived(game.record);
  const names = $derived({ white: LOCAL_NAMES[game.white], black: LOCAL_NAMES[otherPlayer(game.white)] });

  let snapshot = $derived(record.snapshot());
  // Of its own, so that only a new move brings the board back to the latest position, and not every new snapshot.
  const moveCount = $derived(snapshot.sans.length);
  let shown = $derived(moveCount);
  const isEarlier = $derived(!game.outcome && shown < moveCount);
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

  const pressClaimButton = (): void => {
    shown = moveCount;
    flushSync();
    board.pressClaimButton();
  };
</script>

<main class="board-screen">
  <GameBoard
    bind:this={board}
    bind:claiming
    game={snapshot}
    {shown}
    {isEarlier}
    isActive={!game.outcome}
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
      {@render result()}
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
    <div class="moves"><MovesPanel sans={snapshot.sans} bind:shown {isEarlier} {sounds} /></div>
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
