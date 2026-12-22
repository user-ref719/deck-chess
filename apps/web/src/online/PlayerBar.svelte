<script lang="ts">
  import { clockText } from './onlineText.ts';

  interface Props {
    name: string;
    isConnected: boolean;
    remainingMs: number;
    isRunning: boolean;
  }

  const { name, isConnected, remainingMs, isRunning }: Props = $props();

  const LOW_TIME_MS = 20_000;
</script>

<div class="bar">
  <span class="name">{name}{#if !isConnected}<small>disconnected</small>{/if}</span>
  <span class={['clock', { running: isRunning, low: remainingMs < LOW_TIME_MS }]} role="timer" aria-label="Clock of {name}">
    {clockText(remainingMs)}
  </span>
</div>

<style>
  .bar {
    display: flex;
    gap: 1rem;
    align-items: center;
    justify-content: space-between;
    background: var(--panel);
  }

  .name {
    padding-left: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    margin-left: 0.5rem;
    color: #e88;
  }

  .clock {
    padding: 0.3rem 1rem;
    color: var(--dim);
    font-size: 1.8rem;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .running {
    background: #384722;
    color: #fff;
  }

  .running.low {
    background: #7a2420;
  }
</style>
