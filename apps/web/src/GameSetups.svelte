<script lang="ts">
  import { colorOf } from 'rules';
  import type { HistoryEntry } from 'server/protocol';
  import SaveSetupButton from './SaveSetupButton.svelte';
  import type { PlayerNames } from './seriesText.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import SetupStrip from './SetupStrip.svelte';

  interface Props {
    library: SetupLibrary;
    /** The last one is the game whose setups are shown. */
    games: readonly HistoryEntry[];
    names: PlayerNames;
  }

  const { library, games, names }: Props = $props();

  const game = $derived(games.at(-1));
</script>

{#if game}
  <div class="setups" role="group" aria-label="Setups of this game">
    {#each [0, 1] as const as player (player)}
      <div>
        <span>{names[player]}</span>
        <SetupStrip code={game.setups[player]} color={colorOf(player, game.white)} />
        <SaveSetupButton {library} code={game.setups[player]} playerName={names[player]} gameNumber={games.length} />
      </div>
    {/each}
  </div>
{/if}

<style>
  .setups {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.8rem;
    padding: 0.6rem 0.8rem 0.2rem;
    border-top: 1px solid var(--line);
    font-size: 0.85rem;
    text-align: center;
  }

  .setups > div {
    display: grid;
    min-width: 0;
  }

  .setups > div > span {
    margin-bottom: 0.2rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
