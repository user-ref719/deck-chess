<script lang="ts">
  import { copyCode } from './copyText.ts';
  import ImportCodeForm from './ImportCodeForm.svelte';
  import SavedSetupList from './SavedSetupList.svelte';
  import { isKingOn } from './setupDraft.ts';
  import { MAX_NAME_LENGTH, type SavedSetup, type SetupLibrary } from './setupLibrary.ts';
  import { KING_BARRED_MESSAGE } from './setupText.ts';

  interface Props {
    library: SetupLibrary;
    /** The saved setups that may be shown now. */
    setups: readonly SavedSetup[];
    note: string | undefined;
    /** The setup on the board, once it is complete. */
    code: string | undefined;
    /** Setups with the king on one of these files cannot be loaded. */
    barredKingFiles: readonly number[];
    onload: (code: string) => void;
    onchange: (() => void) | undefined;
  }

  const { library, setups, note, code, barredKingFiles, onload, onchange }: Props = $props();

  let name = $state('');
  let copyMessage = $state('');

  const save = (event: SubmitEvent): void => {
    event.preventDefault();
    if (!code || !name.trim()) return;
    library.save(name.trim(), code);
    name = '';
    onchange?.();
  };
</script>

<div class="panel">
  <div class="line">
    <span>Setup code: <code>{code ?? '–'}</code></span>
    <button disabled={!code} onclick={async () => code && (copyMessage = await copyCode(code))}>Copy code</button>
  </div>
  <p class="note" role="status">{copyMessage}</p>
  <form class="line" autocomplete="off" onsubmit={save}>
    <input aria-label="Name for this setup" placeholder="Name for this setup" maxlength={MAX_NAME_LENGTH} bind:value={name} />
    <button disabled={!code || !name.trim()}>Save</button>
  </form>
  <ImportCodeForm
    label="Import"
    objection={imported => (isKingOn(imported, barredKingFiles) ? KING_BARRED_MESSAGE : undefined)}
    onimport={onload}
  />
  {#if note}
    <p class="note">{note}</p>
  {/if}
  <SavedSetupList {library} {setups} {barredKingFiles} onopen={({ code }) => onload(code)} {onchange} />
</div>

<style>
  .line {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--button-gap);
    align-items: center;
  }

  code {
    user-select: all;
  }
</style>
