<script lang="ts">
  import { colorOf, scoreOf } from 'rules';
  import type { HistoryEntry } from 'server/protocol';
  import type { AnalysesView } from './analysis/gameAnalyses.ts';
  import StartEvaluation from './analysis/StartEvaluation.svelte';
  import { END_REASONS } from './gameText.ts';
  import { type PlayerNames, pointsText } from './seriesText.ts';
  import SaveSetupButton from './SaveSetupButton.svelte';
  import type { SetupLibrary } from './setupLibrary.ts';
  import SetupStrip from './SetupStrip.svelte';

  interface Props {
    library: SetupLibrary;
    games: readonly HistoryEntry[];
    names: PlayerNames;
    analyses: AnalysesView;
  }

  const { library, games, names, analyses }: Props = $props();
</script>

<section class="panel" aria-label="Summary of the series">
  <h2><span>{names[0]}</span><span>{names[1]}</span></h2>
  <ol>
    {#each games as game, index (index)}
      {const review = $derived(analyses.reviews.get(game.pgn))}
      <li>
        <SetupStrip code={game.setups[0]} color={colorOf(0, game.white)} />
        <strong>{scoreOf([game]).map(pointsText).join(' – ')}</strong>
        <SetupStrip code={game.setups[1]} color={colorOf(1, game.white)} />
        <div>
          <SaveSetupButton {library} code={game.setups[0]} playerName={names[0]} gameNumber={index + 1} />
          <span>
            Game {index + 1} · {END_REASONS[game.reason]}
            {#if review}<br /><StartEvaluation {review} />{/if}
          </span>
          <SaveSetupButton {library} code={game.setups[1]} playerName={names[1]} gameNumber={index + 1} />
        </div>
      </li>
    {/each}
  </ol>
</section>

<style>
  section {
    width: min(60rem, 100%);
    margin: 1.5rem auto 0;
    padding: 0.8rem;
  }

  h2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3.4rem;
    margin: 0 0 0.6rem;
    font-size: 1.1rem;
    text-align: center;
  }

  h2 span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ol {
    display: grid;
    gap: 0.9rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr 3.4rem 1fr;
    align-items: center;
    text-align: center;
  }

  strong {
    color: #fff;
    white-space: nowrap;
  }

  li > div {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    justify-content: space-between;
    color: var(--dim);
    font-size: 0.85rem;
  }
</style>
