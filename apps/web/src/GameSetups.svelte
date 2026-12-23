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
  <div class="section setups" role="group" aria-label="Setups of this game">
    {#each [0, 1] as const as player (player)}
      <div>
        <span class="label">{names[player]}</span>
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
    gap: var(--group-gap);
    text-align: center;
  }

  .setups > div {
    display: grid;
    gap: var(--label-gap);
    min-width: 0;
  }

  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
