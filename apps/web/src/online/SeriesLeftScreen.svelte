<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import CopyPgnButtons from '../CopyPgnButtons.svelte';
  import NextStep from './NextStep.svelte';
  import type { OnlineRoom, OnlineView } from './onlineRoom.ts';
  import { ticks } from './ticks.svelte.ts';

  /** Shown instead of a game if somebody has left the series while the players were building. */
  const { view, room, onlineRoom }: { view: OnlineView; room: RoomState; onlineRoom: OnlineRoom } = $props();

  const time = ticks(1000);
</script>

<main class="sheet panel">
  <h1>The series is over</h1>
  <NextStep
    {view}
    {room}
    isLinked={view.link === 'connected' && !view.problem}
    now={time.now}
    onrequest={request => onlineRoom.request(request)}
  />
  <CopyPgnButtons games={view.games} />
</main>
