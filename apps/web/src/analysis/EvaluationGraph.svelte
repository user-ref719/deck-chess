<script lang="ts">
  import { numberedMove } from '../gameText.ts';
  import { type Evaluations, type Judgement, JUDGEMENT_SIGNS } from './reviewedGame.ts';
  import { scoreText, winningChances } from './score.ts';

  interface Props {
    sans: readonly string[];
    evaluations: Evaluations;
    judgements: readonly (Judgement | undefined)[];
    /** The number of moves that lead to the position on the board. */
    shown: number;
    onshow: (moveCount: number) => void;
  }

  const { sans, evaluations, judgements, shown, onshow }: Props = $props();

  const last = $derived(evaluations.length - 1);
  /** In percent of the width and the height; White's advantage is above the middle. */
  const points = $derived(
    evaluations.flatMap((evaluation, index) =>
      evaluation ? [{ index, x: (100 * index) / last, y: 50 - 48 * winningChances(evaluation.score) }] : [],
    ),
  );
  const line = $derived(points.map(({ x, y }) => `${x},${y}`).join(' '));
  const area = $derived(`0,50 ${line} ${points.at(-1)?.x ?? 0},50`);
  const marks = $derived(
    points.flatMap(({ index, x, y }) => {
      const judgement = judgements[index];
      return judgement ? [{ index, x, y, judgement }] : [];
    }),
  );

  let pointed = $state<number>();
  const hint = $derived.by(() => {
    const evaluation = pointed === undefined ? undefined : evaluations[pointed];
    if (pointed === undefined || !evaluation) return undefined;
    const judgement = judgements[pointed];
    const move = pointed === 0 ? 'Start' : numberedMove(sans, pointed) + (judgement ? JUDGEMENT_SIGNS[judgement] : '');
    return { move, score: scoreText(evaluation.score), x: (100 * pointed) / last };
  });

  const positionAt = (event: MouseEvent & { currentTarget: HTMLElement }): number => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return Math.min(last, Math.max(0, Math.round((last * (event.clientX - left)) / width)));
  };

  /** Without a place the click comes from the keyboard, for which there are the arrow keys. */
  const press = (event: MouseEvent & { currentTarget: HTMLElement }): void => {
    if (event.detail > 0) onshow(positionAt(event));
  };
</script>

<button
  aria-label="Evaluation graph: press a place to go to that move"
  onclick={press}
  onmousemove={event => (pointed = positionAt(event))}
  onmouseleave={() => (pointed = undefined)}
>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <clipPath id="above-middle"><rect width="100" height="50" /></clipPath>
    <clipPath id="below-middle"><rect y="50" width="100" height="50" /></clipPath>
    <polygon class="white" points={area} clip-path="url(#above-middle)" />
    <polygon class="black" points={area} clip-path="url(#below-middle)" />
    <line class="middle" x2="100" y1="50" y2="50" />
    <polyline points={line} />
  </svg>
  <span class="shown" style:left="{(100 * shown) / last}%"></span>
  {#each marks as { index, x, y, judgement } (index)}
    <span class={['mark', judgement]} style:left="{x}%" style:top="{y}%"></span>
  {/each}
  {#if hint}
    <span class="pointed" style:left="{hint.x}%"></span>
    <span class="hint" style:left="{hint.x}%" style:translate="{-hint.x}%">{hint.move} <b>{hint.score}</b></span>
  {/if}
</button>

<style>
  button {
    position: relative;
    display: block;
    width: 100%;
    height: 80px;
    padding: 0;
    border-radius: var(--radius-board);
    background: var(--bar-dark);
  }

  button:hover {
    background: var(--bar-dark);
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .white {
    fill: var(--bar-light);
    fill-opacity: 0.85;
  }

  .black {
    fill: var(--bar-unknown);
  }

  .middle {
    stroke: var(--label);
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }

  polyline {
    fill: none;
    stroke: var(--bar-middle);
    stroke-linejoin: round;
    stroke-width: 2px;
    vector-effect: non-scaling-stroke;
  }

  span {
    position: absolute;
    pointer-events: none;
  }

  .shown,
  .pointed {
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background: var(--king-mark);
  }

  .pointed {
    background: var(--label);
  }

  .mark {
    width: 8px;
    height: 8px;
    margin: -4px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--bar-dark);
  }

  .mistake {
    background: var(--mistake);
  }

  .blunder {
    background: var(--blunder);
  }

  .hint {
    bottom: calc(100% + 2px);
    z-index: 5;
    padding: 3px 8px;
    border-radius: var(--radius-control);
    background: var(--bar-dark);
    font-size: var(--size-small);
    font-weight: 400;
    white-space: nowrap;
  }
</style>
