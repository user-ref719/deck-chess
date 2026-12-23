<script lang="ts">
  import { copyCode } from './copyText.ts';
  import SavedSetupRow from './SavedSetupRow.svelte';
  import { isKingOn } from './setupDraft.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';

  interface Props {
    library: SetupLibrary;
    /** The saved setups that may be shown now. */
    setups: readonly SavedSetup[];
    /** Setups with the king on one of these files cannot be opened. */
    barredKingFiles?: readonly number[];
    /** Whether opening a setup means editing it. */
    isEditable?: boolean;
    onopen: (setup: SavedSetup) => void;
    onchange?: (() => void) | undefined;
  }

  const { library, setups, barredKingFiles = [], isEditable = false, onopen, onchange }: Props = $props();

  let copyMessage = $state('');

  const change = (action: () => void): void => {
    action();
    onchange?.();
  };
</script>

<p class="note" role="status">{copyMessage}</p>
{#if !library.isPersistent}
  <p class="note">This browser does not let the site store data. Saved setups are lost when you close or reload the page.</p>
{/if}

<ul class="section" aria-label="Saved setups">
  {#each setups as setup (setup.id)}
    <SavedSetupRow
      {setup}
      {isEditable}
      isBarred={isKingOn(setup.code, barredKingFiles)}
      onopen={() => onopen(setup)}
      oncopy={async () => (copyMessage = await copyCode(setup.code))}
      onrename={name => change(() => library.change(setup.id, { name }))}
      ondefaultchange={() => change(() => library.setDefault(setup.isDefault ? undefined : setup.id))}
      onremove={() => change(() => library.remove(setup.id))}
    />
  {:else}
    <li class="note">No saved setups yet.</li>
  {/each}
</ul>

<style>
  p {
    overflow-wrap: anywhere;
  }

  ul {
    display: grid;
    gap: var(--button-gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
