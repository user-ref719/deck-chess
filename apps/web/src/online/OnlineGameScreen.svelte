<script lang="ts">
  import type { Color } from 'rules';
  import type { RoomState } from 'server/protocol';
  import GameBoard from '../GameBoard.svelte';
  import MoveList from '../MoveList.svelte';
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
  }

  const { view, room, game, onlineRoom }: Props = $props();

  const time = ticks(100);
  let claiming = $state(false);
  let board: GameBoard;

  const them = $derived<Color>(game.you === 'white' ? 'black' : 'white');
  const snapshot = $derived(game.snapshot);
  const isLinked = $derived(view.link === 'connected' && !view.problem);
  const lookMs = $derived(game.result ? 0 : timeLeft(game.clocks.startsInMs, game.clocksReadAt, time.now));
  const isActive = $derived(isLinked && !game.result && lookMs === 0 && snapshot.position.turn === game.you);

  const remaining = (color: Color): number => clockNow(game.clocks, game.clocksReadAt, color, time.now);
  const request = (type: RoomRequest): void => onlineRoom.request(type);
  const isRunning = (color: Color): boolean => game.clocks.running === color && lookMs === 0;
</script>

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
      player={game.you}
      {isActive}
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
      <OnlineResultPanel {view} {room} {game} result={game.result} {isLinked} now={time.now} onrequest={request} />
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
        onclaim={() => board.pressClaimButton()}
        onrequest={request}
      />
    {/if}
  </div>
  <div class="moves"><MoveList sans={snapshot.sans} /></div>
</main>

<style>
  .online-game {
    grid-template:
      'board opponent' auto
      'board moves' minmax(8rem, 1fr)
      'board you' auto
      'board controls' auto
      / var(--board-size) 19rem;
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
  }

  .moves {
    display: flex;
    grid-area: moves;
    min-height: 0;
    background: var(--panel);
  }

  @media (max-width: 800px) {
    .online-game {
      grid-template:
        'opponent' auto
        'board' auto
        'you' auto
        'controls' auto
        'moves' 10rem
        / 100%;
    }
  }
</style>
