<script lang="ts">
  import { MAX_NAME_LENGTH, type SavedSetup } from './setupLibrary.ts';
  import SetupStrip from './SetupStrip.svelte';

  interface Props {
    setup: SavedSetup;
    /** Whether the king rule forbids this setup in the next game. */
    isBarred: boolean;
    /** Whether opening the setup means editing it. Then there is a button for it, and the pieces are shown. */
    isEditable: boolean;
    onopen: () => void;
    oncopy: () => void;
    onrename: (name: string) => void;
    ondefaultchange: () => void;
    onremove: () => void;
  }

  const { setup, isBarred, isEditable, onopen, oncopy, onrename, ondefaultchange, onremove }: Props = $props();

  let mode = $state<'show' | 'rename' | 'delete'>('show');
  let newName = $state('');

  const startRenaming = (): void => {
    newName = setup.name;
    mode = 'rename';
  };

  const rename = (event: SubmitEvent): void => {
    event.preventDefault();
    if (!newName.trim()) return;
    onrename(newName.trim());
    mode = 'show';
  };

  const focus = (input: HTMLInputElement): void => input.select();
</script>

<li>
  {#if mode === 'rename'}
    <form autocomplete="off" onsubmit={rename}>
      <input aria-label="New name" maxlength={MAX_NAME_LENGTH} bind:value={newName} {@attach focus} />
      <div class="actions">
        <button disabled={!newName.trim()}>Save name</button>
        <button type="button" onclick={() => (mode = 'show')}>Cancel</button>
      </div>
    </form>
  {:else}
    <button class="open" disabled={isBarred} onclick={onopen}>
      <span>
        {setup.name}
        {#if setup.isDefault}<small>default</small>{/if}
        {#if isBarred}<small>king file used</small>{/if}
      </span>
      {#if isEditable}
        <SetupStrip code={setup.code} color="white" />
      {:else}
        <code>{setup.code}</code>
      {/if}
    </button>
    <div class={['actions', { roomy: isEditable }]}>
      {#if mode === 'delete'}
        <button class="danger" onclick={onremove}>Delete for good</button>
        <button onclick={() => (mode = 'show')}>Keep</button>
      {:else}
        {#if isEditable}<button onclick={onopen}>Edit</button>{/if}
        <button onclick={ondefaultchange}>{setup.isDefault ? 'Not default' : 'Make default'}</button>
        <button onclick={oncopy}>Copy code</button>
        <button onclick={startRenaming}>Rename</button>
        <button onclick={() => (mode = 'delete')}>Delete</button>
      {/if}
    </div>
  {/if}
</li>

<style>
  li {
    border-bottom: 1px solid var(--line);
  }

  li:last-child {
    border-bottom: 0;
  }

  form {
    padding-top: 0.5rem;
  }

  form input {
    width: calc(100% - 2rem);
    margin: 0 1rem;
  }

  .open {
    display: flex;
    gap: 0.8rem;
    align-items: baseline;
    justify-content: space-between;
    width: 100%;
    padding: 0.7rem 1rem 0.3rem;
    text-align: left;
  }

  .open:disabled:disabled {
    opacity: 0.45;
  }

  .open > span:first-child {
    overflow-wrap: anywhere;
  }

  small {
    margin-left: 0.5rem;
    padding: 0.1rem 0.4rem;
    border-radius: 3px;
    background: var(--raised);
    color: var(--dim);
  }

  .actions {
    display: flex;
    padding: 0 0.4rem;
  }

  .actions button {
    padding: 0.6rem 0.45rem;
    color: var(--dim);
    font-size: 0.8rem;
  }

  .actions .danger {
    color: #e88;
  }

  /* The page of the decks has room for the pieces and for buttons that a finger hits easily. */
  .open:has(+ .roomy) {
    display: grid;
    grid-template-columns: minmax(0, 20rem);
    gap: 0.4rem;
    justify-content: start;
  }

  .actions.roomy {
    flex-wrap: wrap;
    padding: 0 0.6rem 0.3rem;
  }

  .roomy button {
    padding: 0.9rem 0.4rem;
    font-size: 0.85rem;
  }
</style>
