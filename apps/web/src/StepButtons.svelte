<script lang="ts">
  import { positionAfter, type Step, stepForKey } from './browsing.ts';

  interface Props {
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** The number of moves of the whole game. */
    last: number;
    /** Whether the game is going on and has already left the position on the board. */
    isEarlier?: boolean;
    onshow: (moveCount: number) => void;
  }

  const { shown, last, isEarlier = false, onshow }: Props = $props();

  const STEPS: readonly { step: Step; label: string; icon: string }[] = [
    { step: 'start', label: 'Go to the start', icon: 'M6 5v14M18 5l-9 7 9 7z' },
    { step: 'back', label: 'One move back', icon: 'M16 5l-9 7 9 7z' },
    { step: 'forward', label: 'One move forward', icon: 'M8 5l9 7-9 7z' },
    { step: 'end', label: 'Go to the end', icon: 'M18 5v14M6 5l9 7-9 7z' },
  ];

  const targetOf = (step: Step): number => positionAfter(step, shown, last);

  const pressKey = (event: KeyboardEvent): void => {
    const step = stepForKey(event);
    if (!step) return;
    // Otherwise the page would scroll.
    event.preventDefault();
    onshow(targetOf(step));
  };
</script>

<svelte:window onkeydown={pressKey} />

{#snippet button({ step, label, icon }: (typeof STEPS)[number])}
  <!-- Not disabled at the end of the way: some browsers send no arrow keys while a disabled button has the focus. -->
  <button
    class={{ back: isEarlier && step === 'end' }}
    aria-label={label}
    title={label}
    aria-disabled={targetOf(step) === shown}
    onclick={() => onshow(targetOf(step))}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
  </button>
{/snippet}

<div role="group" aria-label="Browse through the moves">
  {#each STEPS.slice(0, 2) as step (step.step)}{@render button(step)}{/each}
  <span role="status">{isEarlier ? 'Earlier position' : ''}</span>
  {#each STEPS.slice(2) as step (step.step)}{@render button(step)}{/each}
</div>

<style>
  /* The place for the text is always there, so that no button moves away from under a finger. */
  div {
    display: grid;
    flex: none;
    grid-template-columns: 1fr 1fr 5rem 1fr 1fr;
    align-items: stretch;
    border-bottom: 1px solid var(--line);
  }

  span {
    align-self: center;
    color: var(--earlier);
    font-size: 0.85rem;
    line-height: 1.15;
    text-align: center;
  }

  button {
    display: grid;
    place-items: center;
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
    /* Two quick presses are two moves and not a zoom. */
    touch-action: manipulation;
  }

  button:hover {
    background: var(--raised);
  }

  button[aria-disabled='true'] {
    background: none;
    cursor: default;
    opacity: 0.35;
  }

  .back {
    color: var(--earlier);
  }

  svg {
    width: 1.4rem;
    fill: currentColor;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 2;
  }
</style>
