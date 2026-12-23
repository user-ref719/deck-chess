<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import { countdownText, timeLeft } from './onlineText.ts';
  import { ticks } from './ticks.svelte.ts';

  const { room, readAt }: { room: RoomState; readAt: number } = $props();

  const time = ticks(200);
</script>

<span role="timer" aria-label="Time left to build">{countdownText(timeLeft(room.setupEndsInMs ?? 0, readAt, time.now))}</span>

<style>
  span {
    padding: 5px 10px;
    border-radius: var(--radius-control);
    background: var(--selected);
    color: var(--on-selected);
    font-size: var(--size-option);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.2;
  }
</style>
