<script lang="ts">
  import { CLASSICAL_SETUP, type Color, isValidSetupCode, randomSetupCode } from 'rules';
  import type { Snippet } from 'svelte';
  import SetupBoard from './SetupBoard.svelte';
  import { EMPTY_DRAFT, type SetupDraft } from './setupDraft.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';
  import { setupNotes } from './setupText.ts';
  import SetupLibraryPanel from './SetupLibraryPanel.svelte';

  interface Props {
    library: SetupLibrary;
    /** The saved setups that may be shown now. */
    savedSetups: () => readonly SavedSetup[];
    libraryNote?: string | undefined;
    color: Color;
    onready: (code: string) => void;
    onlibrarychange?: () => void;
    /** Whose turn it is to build and what happens next. */
    children: Snippet;
  }

  const { library, savedSetups, libraryNote, color, onready, onlibrarychange, children }: Props = $props();

  let draft = $state<SetupDraft>(EMPTY_DRAFT);
  let isLibraryOpen = $state(false);

  const isComplete = $derived(isValidSetupCode(draft));

  const show = (next: SetupDraft): void => {
    draft = next;
  };
</script>

<SetupBoard {color} {draft} onchange={show} />

<section class="panel">
  <div class="status">
    {@render children()}
  </div>
  <div class="buttons">
    <button onclick={() => show(randomSetupCode())}>Random</button>
    <button onclick={() => show(CLASSICAL_SETUP)}>Classical</button>
    <button aria-expanded={isLibraryOpen} onclick={() => (isLibraryOpen = !isLibraryOpen)}>Saved setups</button>
    <button class="active" disabled={!isComplete} onclick={() => onready(draft)}>Ready</button>
  </div>
  <div class="notes" role="status">
    {#each setupNotes(draft) as note (note)}
      <p>{note}</p>
    {/each}
  </div>
  {#if isLibraryOpen}
    <SetupLibraryPanel {library} {savedSetups} note={libraryNote} code={isComplete ? draft : undefined} onload={show} onchange={onlibrarychange} />
  {/if}
</section>

<style>
  .panel {
    align-self: start;
  }

  .status {
    padding: 0.8rem 1rem;
    border-bottom: 1px solid var(--line);
    font-size: 0.9rem;
  }

  .status :global(:where(strong)) {
    display: block;
    margin-bottom: 0.2rem;
    font-size: 1.1rem;
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  button[aria-expanded='true'] {
    background: var(--raised);
  }

  .notes {
    color: var(--dim);
    font-size: 0.85rem;
  }

  .notes p {
    margin: 0.6rem 1rem;
  }
</style>
