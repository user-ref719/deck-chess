<script lang="ts">
  import type { Color } from 'rules';
  import { type Score, scoreText, winningChances } from './score.ts';

  interface Props {
    /** Undefined as long as the engine has not looked at the position. */
    score: Score | undefined;
    orientation: Color;
  }

  const { score, orientation }: Props = $props();

  const whitePercent = $derived(score ? 50 + 50 * winningChances(score) : 50);
  const isWhiteAhead = $derived(whitePercent >= 50);
  /** The number stands at the end of the bar that belongs to the side with the better position. */
  const isTextBelow = $derived(isWhiteAhead === (orientation === 'white'));
</script>

<div
  class={['bar', { unknown: !score, flipped: orientation === 'black' }]}
  role="img"
  aria-label={score ? `Evaluation: ${scoreText(score)}` : 'No evaluation yet'}
>
  <div class="white" style:height="{whitePercent}%"></div>
  {#if score}
    <span class={{ below: isTextBelow, dark: isWhiteAhead }}>{scoreText(score)}</span>
  {/if}
</div>

<style>
  .bar {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    overflow: hidden;
    border-radius: var(--radius-board);
    background: var(--bar-dark);
  }

  .flipped {
    justify-content: flex-start;
  }

  .white {
    background: var(--bar-light);
    transition: height 0.4s ease;
  }

  .unknown,
  .unknown .white {
    background: var(--bar-unknown);
  }

  /* The middle, so that a small advantage can be seen. */
  .bar::after {
    position: absolute;
    top: 50%;
    right: 0;
    left: 0;
    height: 2px;
    margin-top: -1px;
    background: var(--bar-middle);
    content: '';
  }

  span {
    position: absolute;
    top: 5px;
    right: 0;
    left: 0;
    color: var(--text);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: -0.03em;
    text-align: center;
  }

  .below {
    top: auto;
    bottom: 5px;
  }

  .dark {
    color: var(--on-selected);
  }

  @media (prefers-reduced-motion: reduce) {
    .white {
      transition: none;
    }
  }
</style>
