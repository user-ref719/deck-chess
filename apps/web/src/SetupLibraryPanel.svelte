<script lang="ts">
  import type { LocalSetupPhase } from './localSetupPhase.ts';
  import SavedSetupRow from './SavedSetupRow.svelte';
  import { MAX_NAME_LENGTH, type SetupLibrary } from './setupLibrary.ts';
  import { INVALID_CODE_MESSAGE, readSetupCode } from './setupText.ts';

  interface Props {
    library: SetupLibrary;
    setupPhase: LocalSetupPhase;
    /** The setup on the board, once it is complete. */
    code: string | undefined;
    onload: (code: string) => void;
  }

  const { library, setupPhase, code, onload }: Props = $props();

  let setups = $derived(setupPhase.savedSetups());
  let isPersistent = $derived(library.isPersistent);
  let name = $state('');
  let pastedCode = $state('');
  let importError = $state('');
  let copyMessage = $state('');

  const refresh = (): void => {
    setups = setupPhase.savedSetups();
    isPersistent = library.isPersistent;
  };

  const rename = (id: string, newName: string): void => {
    library.rename(id, newName);
    refresh();
  };

  const remove = (id: string): void => {
    library.remove(id);
    refresh();
  };

  const save = (event: SubmitEvent): void => {
    event.preventDefault();
    if (!code || !name.trim()) return;
    library.save(name.trim(), code);
    name = '';
    refresh();
  };

  const importCode = (event: SubmitEvent): void => {
    event.preventDefault();
    const imported = readSetupCode(pastedCode);
    importError = imported ? '' : INVALID_CODE_MESSAGE;
    if (!imported) return;
    pastedCode = '';
    onload(imported);
  };

  const copy = async (copied: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(copied);
      copyMessage = `Copied ${copied}.`;
    } catch {
      // Browsers block copying without HTTPS, or if the user has forbidden it.
      copyMessage = `The browser blocked copying. Select and copy the code by hand: ${copied}`;
    }
  };
</script>

<div class="library">
  <div class="line">
    <span>Setup code: <code>{code ?? '–'}</code></span>
    <button disabled={!code} onclick={() => code && copy(code)}>Copy code</button>
  </div>
  <form class="line" autocomplete="off" onsubmit={save}>
    <input aria-label="Name for this setup" placeholder="Name for this setup" maxlength={MAX_NAME_LENGTH} bind:value={name} />
    <button disabled={!code || !name.trim()}>Save</button>
  </form>
  <form class="line" autocomplete="off" onsubmit={importCode}>
    <input
      aria-label="Setup code to import"
      placeholder="Paste a setup code"
      autocapitalize="characters"
      spellcheck="false"
      aria-invalid={importError !== ''}
      bind:value={pastedCode}
      oninput={() => (importError = '')}
    />
    <button disabled={!pastedCode.trim()}>Import</button>
  </form>
  <p class="error" role="alert">{importError}</p>
  <p role="status">{copyMessage}</p>

  {#if !isPersistent}
    <p>This browser does not let the site store data. Saved setups are lost when you close or reload the page.</p>
  {/if}
  {#if setupPhase.hidesSavedSetups}
    <p>Setups that White has just saved are hidden until the game starts.</p>
  {/if}

  <ul aria-label="Saved setups">
    {#each setups as setup (setup.id)}
      <SavedSetupRow
        {setup}
        onload={() => onload(setup.code)}
        oncopy={() => copy(setup.code)}
        onrename={newName => rename(setup.id, newName)}
        onremove={() => remove(setup.id)}
      />
    {:else}
      <li class="empty">No saved setups yet.</li>
    {/each}
  </ul>
</div>

<style>
  .library {
    padding: 0.4rem 0;
    border-top: 1px solid var(--line);
  }

  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: 1rem;
  }

  code {
    user-select: all;
  }

  p {
    margin: 0.4rem 1rem;
    font-size: 0.85rem;
  }

  p:empty {
    display: none;
  }

  .error {
    color: #e88;
  }

  ul {
    margin: 0.4rem 0 0;
    padding: 0;
    border-top: 1px solid var(--line);
    list-style: none;
  }

  .empty {
    padding: 0.8rem 1rem;
    color: var(--dim);
  }
</style>
