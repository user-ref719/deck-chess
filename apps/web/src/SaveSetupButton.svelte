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
  class="quiet"
  disabled={isSaved}
  aria-label="{isSaved ? 'Saved' : 'Save'}: {name}"
  onclick={() => library.save(name, code)}
>
  {isSaved ? 'Saved ✓' : 'Save'}
</button>
