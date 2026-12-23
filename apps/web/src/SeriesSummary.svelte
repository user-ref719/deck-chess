<script lang="ts">
  import { colorOf, scoreOf } from 'rules';
  import type { HistoryEntry } from 'server/protocol';
  import type { AnalysesView } from './analysis/gameAnalyses.ts';
  import StartEvaluation from './analysis/StartEvaluation.svelte';
  import DownloadGamesButton from './DownloadGamesButton.svelte';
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
          <span class="note">
            Game {index + 1} · {END_REASONS[game.reason]}
            {#if review}<br /><StartEvaluation {review} />{/if}
          </span>
          <SaveSetupButton {library} code={game.setups[1]} playerName={names[1]} gameNumber={index + 1} />
        </div>
      </li>
    {/each}
  </ol>
  <DownloadGamesButton {games} label="Download all games as one PGN file" />
</section>

<style>
  section {
    width: min(100% - 2 * var(--page-margin), 960px);
    margin: 24px auto 0;
  }

  section > :global(button) {
    margin-inline: auto;
    width: min(100%, 484px);
  }

  h2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 56px;
    text-align: center;
  }

  h2 span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ol {
    display: grid;
    gap: var(--group-gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr 56px 1fr;
    align-items: center;
    text-align: center;
  }

  li > strong {
    white-space: nowrap;
  }

  li > div {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    justify-content: space-between;
  }
</style>
