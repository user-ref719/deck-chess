<script lang="ts">
  import type { Color } from 'rules';
  import type { RoomState } from 'server/protocol';
  import { flushSync } from 'svelte';
  import GameAnalysis from '../analysis/GameAnalysis.svelte';
  import type { ShownAnalyses } from '../analysis/gameAnalyses.svelte.ts';
  import { reviewedPosition } from '../analysis/gameAnalyses.ts';
  import GameBoard from '../GameBoard.svelte';
  import MovesPanel from '../MovesPanel.svelte';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import { browsingCues, type Sounds } from '../soundCues.ts';
  import OnlineGamePanel from './OnlineGamePanel.svelte';
  import type { OnlineGameView } from './onlineGame.ts';
  import OnlineResultPanel from './OnlineResultPanel.svelte';
  import { type OnlineRoom, type OnlineView, opponentIn, type RoomRequest } from './onlineRoom.ts';
  import { clockNow, timeLeft } from './onlineText.ts';
  import PlayerBar from './PlayerBar.svelte';
  import { ticks } from './ticks.svelte.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    game: OnlineGameView;
    onlineRoom: OnlineRoom;
    library: SetupLibrary;
    sounds: Sounds;
    analyses: ShownAnalyses;
  }

  const { view, room, game, onlineRoom, library, sounds, analyses }: Props = $props();

  const time = ticks(100);
  let claiming = $state(false);
  let board: GameBoard;

  const them = $derived<Color>(game.you === 'white' ? 'black' : 'white');
  const snapshot = $derived(game.snapshot);
  // Of its own, so that only a new move brings the board back to the latest position, and not every new snapshot.
  const moveCount = $derived(snapshot.sans.length);
  let shown = $derived(moveCount);
  const isEarlier = $derived(!game.result && shown < moveCount);
  const pgn = $derived(game.result?.pgn);
  const reviewed = $derived(reviewedPosition(analyses.view, pgn, shown));
  const isLinked = $derived(view.link === 'connected' && !view.problem);
  const lookMs = $derived(game.result ? 0 : timeLeft(game.clocks.startsInMs, game.clocksReadAt, time.now));
  const isActive = $derived(isLinked && !game.result && lookMs === 0 && snapshot.position.turn === game.you);

  const remaining = (color: Color): number => clockNow(game.clocks, game.clocksReadAt, color, time.now);
  const request = (type: RoomRequest): void => onlineRoom.request(type);
  const isRunning = (color: Color): boolean => game.clocks.running === color && lookMs === 0;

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
    <GameAnalysis {analyses} {pgn} sans={snapshot.sans} judgements={reviewed.judgements} {shown} side={game.you} onshow={show} />
  {/if}
{/snippet}

<main class="board-screen online-game">
  <div class="opponent">
    <PlayerBar
      name={game.names[them]}
      isConnected={opponentIn(room)?.connected ?? false}
      remainingMs={remaining(them)}
      isRunning={isRunning(them)}
    />
  </div>
  <div class="board-area">
    <GameBoard
      bind:this={board}
      bind:claiming
      game={snapshot}
      {shown}
      {isEarlier}
      player={game.you}
      {isActive}
      evaluation={reviewed.evaluation}
      revealedAt={game.revealedAt}
      marksKings={lookMs > 0}
      onplay={move => onlineRoom.play(move)}
      onclaim={nextMove => onlineRoom.claimDraw(nextMove)}
    />
  </div>
  <div class="you">
    <PlayerBar
      name="{game.names[game.you]} (you)"
      isConnected={isLinked}
      remainingMs={remaining(game.you)}
      isRunning={isRunning(game.you)}
    />
  </div>
  <div class="controls">
    {#if game.result}
      <OnlineResultPanel {library} {view} {room} {game} result={game.result} {isLinked} now={time.now} {analysis} onrequest={request} />
    {:else}
      <OnlineGamePanel
        {view}
        {room}
        {game}
        {isActive}
        {isLinked}
        {lookMs}
        {claiming}
        now={time.now}
        onclaim={pressClaimButton}
        onrequest={request}
      />
    {/if}
  </div>
  <div class="moves"><MovesPanel sans={snapshot.sans} {shown} {isEarlier} judgements={reviewed.judgements} onshow={show} /></div>
</main>

<style>
  .online-game {
    grid-template:
      'board opponent' auto
      'board moves' minmax(176px, 1fr)
      'board you' auto
      'board controls' auto
      / var(--board-size) var(--column);
    row-gap: 0;
  }

  .opponent {
    grid-area: opponent;
  }

  .board-area {
    grid-area: board;
  }

  .you {
    grid-area: you;
  }

  .controls {
    grid-area: controls;
    padding-top: var(--button-gap);
  }

  .moves {
    display: flex;
    grid-area: moves;
    min-width: 0;
    min-height: 0;
    padding: var(--button-gap) 0;
  }

  @media (max-width: 800px) {
    .online-game {
      grid-template:
        'opponent' auto
        'board' auto
        'you' auto
        'moves' auto
        'controls' auto
        / 100%;
    }

    .moves {
      padding: 1px 0 0;
    }
  }
</style>
