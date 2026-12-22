<script lang="ts">
  import type { Color } from 'rules';
  import { GameRecord } from './gameRecord.ts';
  import { COLOR_NAMES } from './gameText.ts';
  import LocalGameScreen from './LocalGameScreen.svelte';
  import { LocalSetupPhase } from './localSetupPhase.ts';
  import { showTopOfPage } from './page.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import SetupScreen from './SetupScreen.svelte';

  const { library }: { library: SetupLibrary } = $props();

  let setupPhase = $derived(new LocalSetupPhase(library));
  let builder = $state<Color>('white');
  let record = $state.raw<GameRecord>();

  const openSetup = (): void => {
    setupPhase = new LocalSetupPhase(library);
    builder = 'white';
    record = undefined;
    showTopOfPage();
  };

  const submitSetup = (code: string): void => {
    const start = setupPhase.submit(code);
    builder = setupPhase.color;
    if (start) record = new GameRecord(start);
    showTopOfPage();
  };
</script>

<main class="board-screen">
  {#if record}
    <LocalGameScreen {record} onnewgame={openSetup} />
  {:else}
    <!-- A new screen for each player, so that nothing the first one did can stay visible. -->
    {#key builder}
      <SetupScreen
        {library}
        savedSetups={() => setupPhase.savedSetups()}
        libraryNote={setupPhase.hidesSavedSetups
          ? 'Setups that White has just saved are hidden until the game starts.'
          : undefined}
        color={builder}
        onready={submitSetup}
      >
        <strong>{COLOR_NAMES[builder]}: build your setup</strong>
        {#if builder === 'white'}
          Black builds next and does not see your setup.
        {:else}
          White is ready. Both setups appear when the game starts.
        {/if}
      </SetupScreen>
    {/key}
  {/if}
</main>
