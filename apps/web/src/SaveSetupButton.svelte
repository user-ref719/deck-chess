<script lang="ts">
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';
  import { playedSetupName } from './setupText.ts';

  /** Only for setups that both players have already seen. */
  interface Props {
    library: SetupLibrary;
    /** The saved setups that the person at the screen may know of. */
    setups?: readonly SavedSetup[];
    code: string;
    playerName: string;
    gameNumber: number;
  }

  const { library, setups = library.list(), code, playerName, gameNumber }: Props = $props();

  const isSaved = $derived(setups.some(setup => setup.code === code));
  const name = $derived(playedSetupName(playerName, gameNumber));
</script>

<button
  disabled={isSaved}
  aria-label="{isSaved ? 'Saved' : 'Save'}: {name}"
  onclick={() => library.save(name, code)}
>
  {isSaved ? 'Saved ✓' : 'Save'}
</button>

<style>
  button {
    min-height: 2.25rem;
    padding: 0 0.9rem;
    border: 0;
    border-radius: 3px;
    background: none;
    color: var(--accent);
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
    touch-action: manipulation;
  }

  button:hover:enabled {
    background: var(--raised);
  }

  button:disabled {
    color: var(--dim);
    cursor: default;
  }
</style>
