<script lang="ts">
  import type { Color, SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import { COLOR_NAMES } from '../gameText.ts';
  import RadioTiles from '../RadioTiles.svelte';
  import type { PlayerNames } from '../seriesText.ts';
  import { setupContext } from '../setupContext.ts';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import SetupScreen from '../SetupScreen.svelte';
  import { type ComputerView, PLAYER } from './computerPlay.ts';

  interface Props {
    library: SetupLibrary;
    view: ComputerView;
    names: PlayerNames;
    seriesLength: SeriesLength | null;
    oncolor: (color: Color | undefined) => void;
    onready: (code: string) => void;
    footer: Snippet;
  }

  const { library, view, names, seriesLength, oncolor, onready, footer }: Props = $props();

  type Choice = Color | 'random';
  const COLOR_CHOICES: readonly { value: Choice; label: string }[] = [
    { value: 'white', label: 'White' },
    { value: 'black', label: 'Black' },
    { value: 'random', label: 'Random' },
  ];

  const context = $derived({ ...setupContext(view.games, seriesLength, PLAYER), color: view.color });
  const choose = (choice: Choice): void => oncolor(choice === 'random' ? undefined : choice);
</script>

<main class="board-screen setup">
  <SetupScreen
    {library}
    savedSetups={() => library.list()}
    {context}
    ownName={names[0]}
    opponentName={names[1]}
    {onready}
    {footer}
  >
    <strong>Build your setup</strong>
    <p>The computer has already chosen its own, without knowing yours. Both appear when the game starts.</p>
    {#if seriesLength === null}
      <div class="colors">
        <RadioTiles legend="Your colour" name="color" choices={COLOR_CHOICES} bind:value={() => view.color ?? 'random', choose} />
      </div>
    {:else}
      <p>{view.color ? `You play ${COLOR_NAMES[view.color]}.` : 'Colours are drawn when the game starts.'}</p>
    {/if}
  </SetupScreen>
</main>

<style>
  .colors {
    margin-top: 0.7rem;
  }
</style>
