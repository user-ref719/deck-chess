<script lang="ts">
  import type { Color, SeriesLength } from 'rules';
  import type { Snippet } from 'svelte';
  import OptionGroup from '../OptionGroup.svelte';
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

<SetupScreen
  {library}
  savedSetups={() => library.list()}
  {context}
  ownName={names[0]}
  opponentName={names[1]}
  {onready}
  {footer}
>
  <p>The computer has already chosen its own, without knowing yours. Both appear when the game starts.</p>
  {#if seriesLength === null}
    <OptionGroup
      label="Your colour"
      name="color"
      choices={COLOR_CHOICES}
      columns={3}
      bind:value={() => view.color ?? 'random', choose}
    />
  {:else if !view.color}
    <p>Colours are drawn when the game starts.</p>
  {/if}
</SetupScreen>
