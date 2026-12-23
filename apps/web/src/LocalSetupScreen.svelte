<script lang="ts">
  import { otherPlayer, type SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import { COLOR_NAMES } from './gameText.ts';
  import { LOCAL_NAMES, type LocalView } from './localPlay.ts';
  import { setupContext } from './setupContext.ts';
  import type { SetupLibrary } from './setupLibrary.ts';
  import SetupScreen from './SetupScreen.svelte';

  interface Props {
    library: SetupLibrary;
    view: LocalView;
    seriesLength: SeriesLength | null;
    onready: (code: string) => void;
    footer: Snippet;
  }

  const { library, view, seriesLength, onready, footer }: Props = $props();

  const { setupPhase } = $derived(view);
  const builder = $derived(setupPhase.builder);
  const context = $derived(setupContext(view.games, seriesLength, builder));
</script>

<main class="board-screen setup">
  <SetupScreen
    {library}
    savedSetups={() => setupPhase.savedSetups()}
    libraryNote={setupPhase.hidesSavedSetups
      ? `Setups that ${LOCAL_NAMES[0]} has just saved are hidden until the game starts.`
      : undefined}
    {context}
    ownName={LOCAL_NAMES[builder]}
    opponentName={LOCAL_NAMES[otherPlayer(builder)]}
    {onready}
    {footer}
  >
    <strong>{LOCAL_NAMES[builder]}: build your setup</strong>
    <p>{context.color ? `You play ${COLOR_NAMES[context.color]}.` : 'Colours are drawn when the game starts.'}</p>
    <p>
      {#if builder === 0}
        {LOCAL_NAMES[1]} builds next and does not see your setup.
      {:else}
        {LOCAL_NAMES[0]} is ready. Both setups appear when the game starts.
      {/if}
    </p>
  </SetupScreen>
</main>
