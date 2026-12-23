<script lang="ts">
  import { type PlayedGame, scoreOf, type SeriesLength } from 'rules';
  import { gameNumberText, type PlayerNames, pointsText } from './seriesText.ts';

  interface Props {
    names: PlayerNames;
    games: readonly PlayedGame[];
    gameNumber: number;
    seriesLength: SeriesLength | null;
  }

  const { names, games, gameNumber, seriesLength }: Props = $props();

  const score = $derived(scoreOf(games));
</script>

<p class="score-line" aria-label="Score">
  <span class="number">{gameNumberText(gameNumber, seriesLength)}</span>
  <span class="name">{names[0]}</span>
  <strong>{pointsText(score[0])} – {pointsText(score[1])}</strong>
  <span class="name">{names[1]}</span>
</p>

<style>
  p {
    display: flex;
    gap: 0.6rem;
    align-items: baseline;
    justify-content: center;
    margin: 0;
    /* Leaves the corner to the sound switch. */
    padding: 0.35rem 2.75rem;
    background: var(--panel);
    line-height: 1.3;
    white-space: nowrap;
  }

  .number {
    margin-right: 0.4rem;
    color: var(--dim);
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  strong {
    color: #fff;
  }

  @media (max-width: 800px) {
    p {
      gap: 0.4rem;
      padding-left: 0.6rem;
    }

    .number {
      margin-right: 0;
    }
  }
</style>
