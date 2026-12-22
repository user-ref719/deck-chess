<script lang="ts">
  import { CLASSICAL_SETUP, type Color, isValidSetupCode, randomSetupCode } from 'rules';
  import { COLOR_NAMES } from './gameText.ts';
  import type { LocalSetupPhase } from './localSetupPhase.ts';
  import SetupBoard from './SetupBoard.svelte';
  import { EMPTY_DRAFT, type SetupDraft } from './setupDraft.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import { setupNotes } from './setupText.ts';
  import SetupLibraryPanel from './SetupLibraryPanel.svelte';

  interface Props {
    library: SetupLibrary;
    setupPhase: LocalSetupPhase;
    color: Color;
    onready: (code: string) => void;
  }

  const { library, setupPhase, color, onready }: Props = $props();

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
    <strong>{COLOR_NAMES[color]}: build your setup</strong>
    {#if color === 'white'}
      Black builds next and does not see your setup.
    {:else}
      White is ready. Both setups appear when the game starts.
    {/if}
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
    <SetupLibraryPanel {library} {setupPhase} code={isComplete ? draft : undefined} onload={show} />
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

  .status strong {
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
