<script lang="ts">
  import type { Color } from 'rules';
  import { numberedMove } from '../gameText.ts';
  import { boardQuery } from './boardAddress.ts';
  import EvaluationGraph from './EvaluationGraph.svelte';
  import { analysisProgress } from './gameAnalyses.ts';
  import type { ShownAnalyses } from './gameAnalyses.svelte.ts';
  import JudgementSign from './JudgementSign.svelte';
  import { bestSan, type Judgement } from './reviewedGame.ts';
  import { scoreText } from './score.ts';
  import StartEvaluation from './StartEvaluation.svelte';

  interface Props {
    analyses: ShownAnalyses;
    /** Identifies the game that is on the board. */
    pgn: string;
    sans: readonly string[];
    judgements: readonly (Judgement | undefined)[];
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** The colour at the bottom of the board. */
    side: Color;
    onshow: (moveCount: number) => void;
  }

  const { analyses, pgn, sans, judgements, shown, side, onshow }: Props = $props();

  const review = $derived(analyses.view.reviews.get(pgn));
  const progress = $derived(analysisProgress(analyses.view, pgn));
  const evaluation = $derived(review?.evaluations[shown]);
  const judgement = $derived(judgements[shown]);
  const better = $derived(judgement && bestSan(review?.game.positions[shown - 1], review?.evaluations[shown - 1]));
</script>

<section aria-label="Analysis">
  {#if analyses.view.state === 'paused'}
    <p>The analysis goes on when your online game is over.</p>
  {:else}
    {#if review}
      <p class="start"><StartEvaluation {review} /></p>
      {#if sans.length > 0}
        <EvaluationGraph {sans} evaluations={review.evaluations} {judgements} {shown} {onshow} />
        <p class="move">
          {#if shown === 0}
            Press the graph or a move to look at it.
          {:else}
            {numberedMove(sans, shown)}{#if judgement}<JudgementSign {judgement} />{/if}
            {#if evaluation}<strong>{scoreText(evaluation.score)}</strong>{/if}
            {#if better}<span>Better was <strong>{better}</strong></span>{/if}
          {/if}
        </p>
      {/if}
    {/if}
    {#if analyses.view.state === 'failed'}
      <p role="alert">The chess engine could not be loaded, so there is no analysis.</p>
      <button onclick={() => analyses.retry()}>Try again</button>
    {:else if progress}
      <label>
        {progress.isThisGame ? 'Analysing' : 'Analysing the other games'}: {progress.done} of {progress.total}
        <progress value={progress.done} max={progress.total}></progress>
      </label>
    {/if}
    {#if review}
      {const { startFen, moves } = $derived(review.game)}
      <!-- In a new tab, so that the room or the series stays open. -->
      <a href="./{boardQuery({ startFen, moves, shown, side })}" target="_blank">Analyse</a>
    {/if}
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--line);
  }

  p {
    margin: 0;
    padding: 0.5rem 1rem;
  }

  .start {
    color: #fff;
    font-size: 1.1rem;
  }

  /* As high as two lines, so that nothing below it moves while somebody goes through the game. */
  .move {
    min-height: 3.6rem;
    font-size: 0.95rem;
  }

  .move span {
    display: block;
  }

  .move strong {
    color: #fff;
  }

  a {
    padding: 0.7rem;
    text-align: center;
    text-decoration: none;
  }

  a:hover {
    background: var(--raised);
  }

  label {
    display: grid;
    gap: 0.3rem;
    padding: 0 1rem 0.4rem;
    color: var(--dim);
    font-size: 0.85rem;
  }

  progress {
    width: 100%;
    height: 4px;
    border: 0;
    background: var(--line);
    accent-color: var(--accent);
    appearance: none;
  }

  progress::-webkit-progress-bar {
    background: var(--line);
  }

  progress::-webkit-progress-value {
    background: var(--accent);
  }

  progress::-moz-progress-bar {
    background: var(--accent);
  }
</style>
