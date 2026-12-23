<script lang="ts">
  import type { Color } from 'rules';
  import type { Snippet } from 'svelte';
  import SaveSetupButton from './SaveSetupButton.svelte';
  import type { PastSetup } from './setupContext.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';
  import SetupStrip from './SetupStrip.svelte';
  import { playedSetupName } from './setupText.ts';

  interface Props {
    label: string;
    /** Whose setups these are; they are also saved under this name. */
    playerName: string;
    /** The latest one first. */
    setups: readonly PastSetup[];
    /** The colour of the pieces. */
    color: Color;
    orientation: Color;
    library: SetupLibrary;
    /** The saved setups that the person at the screen may know of. */
    savedSetups: readonly SavedSetup[];
    /** Directly below the setups, on their files. */
    children?: Snippet;
  }

  const { label, playerName, setups, color, orientation, library, savedSetups, children }: Props = $props();

  const SHOWN_AT_FIRST = 2;

  let isEverythingShown = $state(false);
  const shown = $derived(isEverythingShown ? setups : setups.slice(0, SHOWN_AT_FIRST));
</script>

<div>
  <!-- As wide as the board, so that every piece stands above or below its file. -->
  <ol aria-label={label}>
    {#each shown as { gameNumber, code } (gameNumber)}
      <li>
        <div class="line">
          <span class="label">{playedSetupName(playerName, gameNumber)}</span>
          <SaveSetupButton {library} setups={savedSetups} {code} {playerName} {gameNumber} />
        </div>
        <div class="on-files"><SetupStrip {code} {color} {orientation} /></div>
      </li>
    {/each}
  </ol>
  {@render children?.()}
  {#if setups.length > SHOWN_AT_FIRST}
    <button class="quiet" aria-expanded={isEverythingShown} onclick={() => (isEverythingShown = !isEverythingShown)}>
      {isEverythingShown ? 'Hide earlier' : 'Show earlier'}
    </button>
  {/if}
</div>

<style>
  ol {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li:not(:first-child) :global(.strip) {
    opacity: 0.7;
  }

  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: -8px 0 -4px;
  }

  li:not(:first-child) .line {
    margin-top: 0;
  }

  /* The word itself stands at the edge. */
  .line > :global(button) {
    margin-right: -12px;
  }

  div > button[aria-expanded] {
    width: 100%;
  }
</style>
