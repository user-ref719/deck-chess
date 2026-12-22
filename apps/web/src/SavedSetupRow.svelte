<script lang="ts">
  import { MAX_NAME_LENGTH, type SavedSetup } from './setupLibrary.ts';

  interface Props {
    setup: SavedSetup;
    /** Whether the king rule forbids this setup in the next game. */
    isBarred: boolean;
    onload: () => void;
    oncopy: () => void;
    onrename: (name: string) => void;
    ondefaultchange: () => void;
    onremove: () => void;
  }

  const { setup, isBarred, onload, oncopy, onrename, ondefaultchange, onremove }: Props = $props();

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
    <button class="load" disabled={isBarred} onclick={onload}>
      <span>
        {setup.name}
        {#if setup.isDefault}<small>default</small>{/if}
        {#if isBarred}<small>king file used</small>{/if}
      </span>
      <code>{setup.code}</code>
    </button>
    <div class="actions">
      {#if mode === 'delete'}
        <button class="danger" onclick={onremove}>Delete for good</button>
        <button onclick={() => (mode = 'show')}>Keep</button>
      {:else}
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

  .load {
    display: flex;
    gap: 0.8rem;
    align-items: baseline;
    justify-content: space-between;
    width: 100%;
    padding: 0.7rem 1rem 0.3rem;
    text-align: left;
  }

  .load:disabled:disabled {
    opacity: 0.45;
  }

  .load span {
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
</style>
