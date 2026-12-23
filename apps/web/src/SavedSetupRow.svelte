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
      <div class="buttons">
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
        <button class="quiet" onclick={onremove}>Delete for good</button>
        <button class="quiet" onclick={() => (mode = 'show')}>Keep</button>
      {:else}
        {#if isEditable}<button class="quiet" onclick={onopen}>Edit</button>{/if}
        <button class="quiet" onclick={ondefaultchange}>{setup.isDefault ? 'Not default' : 'Make default'}</button>
        <button class="quiet" onclick={oncopy}>Copy code</button>
        <button class="quiet" onclick={startRenaming}>Rename</button>
        <button class="quiet" onclick={() => (mode = 'delete')}>Delete</button>
      {/if}
    </div>
  {/if}
</li>

<style>
  li:not(:first-child) {
    padding-top: var(--button-gap);
    border-top: 1px solid var(--line);
  }

  form {
    display: grid;
    gap: var(--button-gap);
  }

  .open {
    display: flex;
    gap: 12px;
    justify-content: space-between;
    width: 100%;
    background: none;
    text-align: left;
  }

  /* Everything in the row begins at the same edge; only the background of the button is wider. */
  .open,
  .actions {
    width: calc(100% + 16px);
    margin: 0 -8px;
    padding-inline: 8px;
  }

  .open:hover:enabled {
    background: var(--raised);
  }

  .open > span:first-child {
    overflow-wrap: anywhere;
  }

  small {
    display: inline-block;
    margin-left: 8px;
    padding: 2px 6px;
    border-radius: var(--radius-control);
    background: var(--raised);
    color: var(--text-2);
    font-size: var(--size-small);
    font-weight: 400;
    white-space: nowrap;
  }

  code {
    font-weight: 400;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    padding-inline: 4px;
  }

  .actions button {
    padding-inline: 4px;
    font-size: var(--size-label);
  }

  .open:has(+ .roomy) {
    display: grid;
    grid-template-columns: minmax(0, 320px);
    gap: var(--label-gap);
    justify-content: start;
  }

  @media (min-width: 801px) {
    .roomy {
      column-gap: 16px;
      justify-content: start;
    }
  }
</style>
