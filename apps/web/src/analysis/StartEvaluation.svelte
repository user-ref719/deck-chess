<script lang="ts">
  import type { GameReview } from './gameAnalyses.ts';
  import { startText } from './score.ts';

  /** How good the two setups of a game are against each other. */
  const { review }: { review: GameReview } = $props();

  const start = $derived(review.evaluations[0]);
</script>

<span>Starting position: <strong>{start ? startText(start.score) : '…'}</strong></span>

<style>
  strong {
    color: #fff;
    white-space: nowrap;
  }
</style>
