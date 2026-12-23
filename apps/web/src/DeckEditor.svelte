<script lang="ts">
  import { CLASSICAL_SETUP, isValidSetupCode, randomSetupCode } from 'rules';
  import { untrack } from 'svelte';
  import OwnSetup from './OwnSetup.svelte';
  import type { SetupDraft } from './setupDraft.ts';
  import { MAX_NAME_LENGTH } from './setupLibrary.ts';
  import SetupNotes from './SetupNotes.svelte';

  interface Props {
    title: string;
    firstName: string;
    firstDraft: SetupDraft;
    onsave: (name: string, code: string) => void;
    oncancel: () => void;
  }

  const { title, firstName, firstDraft, onsave, oncancel }: Props = $props();

  let name = $state(untrack(() => firstName));
  let draft = $state<SetupDraft>(untrack(() => firstDraft));

  const isComplete = $derived(isValidSetupCode(draft));
  const missing = $derived(
    [!isComplete && 'place all eight pieces', !name.trim() && 'give the deck a name'].filter(Boolean).join(' and '),
  );

  const save = (event: SubmitEvent): void => {
    event.preventDefault();
    if (!missing) onsave(name.trim(), draft);
  };
</script>

{#snippet side()}
  <SetupNotes {draft} />
  <form autocomplete="off" onsubmit={save}>
    <input aria-label="Name of the deck" placeholder="Name of the deck" maxlength={MAX_NAME_LENGTH} bind:value={name} />
    <div class="secondary">
      <button type="button" onclick={() => (draft = randomSetupCode())}>Random</button>
      <button type="button" onclick={() => (draft = CLASSICAL_SETUP)}>Classical</button>
      <button type="button" onclick={oncancel}>Cancel</button>
    </div>
    <button class="main" disabled={missing !== ''}>Save deck</button>
    {#if missing}<p class="note">To save, {missing}.</p>{/if}
  </form>
{/snippet}

<h1 class="title-line">{title}</h1>
<main class="setup-screen">
  <OwnSetup label="Setup" color="white" {draft} onchange={next => (draft = next)} {side} />
</main>

<style>
  form {
    display: grid;
    gap: var(--button-gap);
  }

  .secondary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--button-gap);
  }

  @media (max-width: 800px) {
    form {
      margin-top: auto;
    }
  }
</style>
