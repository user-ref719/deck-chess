<script lang="ts">
  import { scoreOf } from 'rules';
  import type { RoomState } from 'server/protocol';
  import { seriesEndText } from '../seriesText.ts';
  import { namesIn, type OnlineView, opponentIn, type RoomRequest } from './onlineRoom.ts';
  import { countdownText, timeLeft } from './onlineText.ts';

  /** What the players can do after a game: wait for the next one of their series or agree on a rematch. */
  interface Props {
    view: OnlineView;
    room: RoomState;
    isLinked: boolean;
    now: number;
    onrequest: (request: RoomRequest) => void;
  }

  const { view, room, isLinked, now, onrequest }: Props = $props();

  const opponent = $derived(opponentIn(room));
  const opponentName = $derived(opponent?.name ?? 'Your opponent');
  const hasOffered = $derived(room.rematchOfferedBy === room.you);
  const isOffered = $derived(room.rematchOfferedBy !== null && !hasOffered);
  const isWaiting = $derived(room.players[room.you]?.ready === true);
</script>

{#if room.phase === 'finished'}
  <div class="status" role="status">
    {#if room.nextGameInMs !== null}
      <p>
        The next game starts by itself in {countdownText(timeLeft(room.nextGameInMs, view.roomReadAt, now))}.
        {#if isWaiting}Waiting for {opponentName}…{:else if opponent?.ready}{opponentName} is ready for it.{/if}
      </p>
    {:else}
      {#if room.seriesEnd}<p class="end">{seriesEndText(room.seriesEnd, namesIn(room), scoreOf(view.games))}</p>{/if}
      {#if isOffered}
        <p>{opponentName} wants a rematch.</p>
      {:else if hasOffered}
        <p>Waiting for {opponentName} to accept the rematch…</p>
      {:else if room.seriesLength}
        <p>A rematch is a new series of {room.seriesLength} games.</p>
      {/if}
    {/if}
  </div>
  <div class="buttons">
    {#if room.nextGameInMs !== null}
      <button class="active" disabled={!isLinked || isWaiting} onclick={() => onrequest('game:next')}>Next game</button>
    {:else}
      <button class="active" disabled={!isLinked || hasOffered} onclick={() => onrequest('rematch:offer')}>
        {isOffered ? 'Accept the rematch' : hasOffered ? 'Rematch offered' : 'Rematch'}
      </button>
    {/if}
  </div>
{/if}

<style>
  .status {
    padding-top: 0;
  }

  .end {
    color: #fff;
    font-weight: 700;
  }
</style>
