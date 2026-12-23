<script lang="ts">
  import { type PlayedGame, scoreOf, type SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import { gameNumberText, type PlayerNames, pointsText } from './seriesText.ts';

  interface Props {
    names: PlayerNames;
    games: readonly PlayedGame[];
    gameNumber: number;
    seriesLength: SeriesLength | null;
    /** Stands on the right, for example a countdown. */
    children?: Snippet;
  }

  const { names, games, gameNumber, seriesLength, children }: Props = $props();

  const score = $derived(scoreOf(games));
</script>

<div class="line">
  <p aria-label="Score">
    <span class="number">{gameNumberText(gameNumber, seriesLength)}</span>
    <span class="score">
      <span class="name">{names[0]}</span>
      <strong>{pointsText(score[0])} – {pointsText(score[1])}</strong>
      <span class="name">{names[1]}</span>
    </span>
  </p>
  {@render children?.()}
</div>

<style>
  .line,
  p {
    display: grid;
    align-items: center;
  }

  .line {
    /* The score stands in the middle of the screen; the corner belongs to the sound switch. */
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
    height: var(--touch);
    padding: 0 var(--touch) 0 var(--page-margin);
    background: var(--panel);
    line-height: 1.2;
    white-space: nowrap;
  }

  p {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
  }

  .number {
    color: var(--label);
    font-size: var(--size-option);
  }

  .score {
    display: flex;
    gap: 8px;
    justify-content: center;
    min-width: 0;
    font-size: var(--size-main);
    font-weight: 700;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  strong {
    flex: none;
  }

  @media (min-width: 801px) {
    .line {
      position: relative;
      grid-template-columns: 1fr auto;
      padding-right: 72px;
    }

    .score {
      position: absolute;
      left: 50%;
      max-width: 60%;
      translate: -50%;
    }
  }
</style>
