<script lang="ts">
  import { CLASSICAL_SETUP, isValidSetupCode, randomSetupCode } from 'rules';
  import { untrack } from 'svelte';
  import SetupBoard from './SetupBoard.svelte';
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

<h1>{title}</h1>
<main class="board-screen setup">
  <SetupBoard color="white" {draft} barredKingFiles={[]} onchange={next => (draft = next)} />
  <section class="panel">
    <form autocomplete="off" onsubmit={save}>
      <input aria-label="Name of the deck" placeholder="Name of the deck" maxlength={MAX_NAME_LENGTH} bind:value={name} />
      <div class="buttons">
        <button type="button" onclick={() => (draft = randomSetupCode())}>Random</button>
        <button type="button" onclick={() => (draft = CLASSICAL_SETUP)}>Classical</button>
        <button type="button" onclick={oncancel}>Cancel</button>
        <button class="active" disabled={missing !== ''}>Save deck</button>
      </div>
    </form>
    {#if missing}<p class="hint">To save, {missing}.</p>{/if}
    <SetupNotes {draft} />
  </section>
</main>

<style>
  /* As high as the sound switch, which would otherwise lie on the board. */
  h1 {
    margin: 0;
    padding: 0.35rem 2.75rem;
    background: var(--panel);
    font-size: 1rem;
    line-height: 1.3;
    text-align: center;
  }

  .panel {
    align-self: start;
  }

  input {
    width: calc(100% - 2rem);
    margin: 0.8rem 1rem;
  }

  .hint {
    margin: 0.6rem 1rem;
  }
</style>
