<script lang="ts">
  import { colorOf, type NormalMove, type Outcome, otherPlayer, type PlayerNumber } from 'rules';
  import type { Snippet } from 'svelte';
  import GameBoard from './GameBoard.svelte';
  import LocalGamePanel from './LocalGamePanel.svelte';
  import { LOCAL_NAMES, type LocalGame } from './localPlay.ts';
  import MoveList from './MoveList.svelte';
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
</script>

<main class="board-screen">
  <GameBoard bind:this={board} bind:claiming game={snapshot} isActive={!game.outcome} onplay={play} onclaim={claimDraw} />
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
        onclaim={() => board.pressClaimButton()}
        {onfinish}
        {onleave}
      />
    {/if}
    <div class="moves"><MoveList sans={snapshot.sans} /></div>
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
    min-height: 8rem;
    background: var(--panel);
  }
</style>
