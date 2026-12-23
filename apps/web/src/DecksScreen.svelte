<script lang="ts">
  import DeckEditor from './DeckEditor.svelte';
  import ImportCodeForm from './ImportCodeForm.svelte';
  import { showTopOfPage } from './page.ts';
  import SavedSetupList from './SavedSetupList.svelte';
  import { EMPTY_DRAFT, type SetupDraft } from './setupDraft.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';

  const { library }: { library: SetupLibrary } = $props();

  /** What the editor starts with; `deck` is undefined for a new one. */
  let edited = $state.raw<{ deck?: SavedSetup; draft: SetupDraft }>();

  const edit = (next: typeof edited): void => {
    edited = next;
    showTopOfPage();
  };

  const save = (name: string, code: string): void => {
    if (edited?.deck) library.change(edited.deck.id, { name, code });
    else library.save(name, code);
    edit(undefined);
  };
</script>

{#if edited}
  <DeckEditor
    title={edited.deck ? 'Edit the deck' : 'New deck'}
    firstName={edited.deck?.name ?? ''}
    firstDraft={edited.draft}
    onsave={save}
    oncancel={() => edit(undefined)}
  />
{:else}
  <main class="card">
    <h1>My decks</h1>
    <p>Your saved setups. They are kept in this browser. The default deck is played online if your time to build runs out.</p>
    <div class="panel">
      <button class="active" onclick={() => edit({ draft: EMPTY_DRAFT })}>New deck</button>
      <ImportCodeForm label="Add by code" onimport={code => edit({ draft: code })} />
      <SavedSetupList {library} setups={library.list()} isEditable onopen={deck => edit({ deck, draft: deck.code })} />
    </div>
  </main>
{/if}

<style>
  .panel {
    margin-top: 1.2rem;
  }

  .active {
    margin-bottom: 0.4rem;
  }

  @media (max-width: 800px) {
    .card {
      padding: 1.5rem 0.8rem;
    }
  }
</style>
