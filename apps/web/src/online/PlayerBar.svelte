<script lang="ts">
  import { clockText, LOW_TIME_MS } from './onlineText.ts';

  interface Props {
    name: string;
    isConnected: boolean;
    remainingMs: number;
    isRunning: boolean;
  }

  const { name, isConnected, remainingMs, isRunning }: Props = $props();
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
    gap: 16px;
    align-items: center;
    justify-content: space-between;
    overflow: hidden;
    border-radius: var(--radius-control);
    background: var(--panel);
    line-height: 1.2;
  }

  .name {
    padding-left: 14px;
    overflow: hidden;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    margin-left: 8px;
    color: var(--error);
    font-size: var(--size-label);
    font-weight: 400;
  }

  .clock {
    min-width: 96px;
    padding: 6px 14px;
    color: var(--text-2);
    font-size: var(--size-clock);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    text-align: right;
  }

  .running {
    background: var(--selected);
    color: var(--on-selected);
  }

  .running.low {
    background: var(--low-time);
  }

  @media (max-width: 800px) {
    .bar {
      border-radius: 0;
    }
  }
</style>
