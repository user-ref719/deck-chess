<script lang="ts">
  import { CLASSICAL_SETUP, isValidSetupCode, randomSetupCode } from 'rules';
  import { type Snippet, untrack } from 'svelte';
  import { COLOR_NAMES } from './gameText.ts';
  import KingFiles from './KingFiles.svelte';
  import OwnSetup from './OwnSetup.svelte';
  import PastSetups from './PastSetups.svelte';
  import { KING_RULE, kingRuleText } from './seriesText.ts';
  import type { SetupContext } from './setupContext.ts';
  import { isKingOn, pocketPieces, type SetupDraft } from './setupDraft.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';
  import SetupLibraryPanel from './SetupLibraryPanel.svelte';
  import SetupNotes from './SetupNotes.svelte';

  interface Props {
    library: SetupLibrary;
    /** The saved setups that may be shown now. */
    savedSetups: () => readonly SavedSetup[];
    libraryNote?: string | undefined;
    context: SetupContext;
    /** Above the board. */
    label?: string;
    /** Also the name under which the own earlier setups are saved. */
    ownName: string;
    opponentName: string;
    onready: (code: string) => void;
    onlibrarychange?: () => void;
    /** What the player has to know while building. */
    children: Snippet;
    /** Rarely used buttons at the bottom. */
    footer?: Snippet;
  }

  const {
    library,
    savedSetups,
    libraryNote,
    context,
    label = 'Your setup',
    ownName,
    opponentName,
    onready,
    onlibrarychange,
    children,
    footer,
  }: Props = $props();

  // Read only once: a message from the server must not undo what the player has built.
  let draft = $state<SetupDraft>(untrack(() => context.firstDraft));
  let isLibraryOpen = $state(false);
  let areOwnSetupsShown = $state(false);

  const setups = $derived(savedSetups());
  const color = $derived(context.color ?? 'white');
  const opponentColor = $derived(color === 'white' ? 'black' : 'white');
  const { barredFiles, opponentBarredFiles, ownSetups, opponentSetups } = $derived(context);
  const isComplete = $derived(isValidSetupCode(draft) && !isKingOn(draft, barredFiles));

  /** Then the pocket already names the files that are closed to it. */
  const isKingLast = $derived(pocketPieces(draft).join('') === 'K');

  const show = (next: SetupDraft): void => {
    draft = next;
  };

  /** On phones it opens behind the buttons at the bottom of the screen. */
  const bringIntoView = (element: HTMLElement): void => element.scrollIntoView({ block: 'nearest' });
</script>

{#snippet above()}
  {#if opponentSetups.length > 0}
    <PastSetups
      label="Earlier setups of {opponentName}"
      playerName={opponentName}
      setups={opponentSetups}
      color={opponentColor}
      orientation={color}
      {library}
      savedSetups={setups}
    >
      {#if opponentBarredFiles.length > 0}
        <KingFiles {opponentName} usedFiles={opponentBarredFiles} orientation={color} />
      {/if}
    </PastSetups>
  {/if}
{/snippet}

{#snippet side()}
  <div class="notes">
    <SetupNotes {draft} />
    {#if barredFiles.length > 0}<p class="note king-rule">{isKingLast ? KING_RULE : kingRuleText(barredFiles)}</p>{/if}
  </div>
  <div class="actions">
    <div class="secondary">
      <button aria-expanded={isLibraryOpen} onclick={() => (isLibraryOpen = !isLibraryOpen)}>My decks</button>
      <button onclick={() => show(randomSetupCode(Math.random, barredFiles))}>Random</button>
      <button disabled={isKingOn(CLASSICAL_SETUP, barredFiles)} onclick={() => show(CLASSICAL_SETUP)}>Classical</button>
    </div>
    <button class="main" disabled={!isComplete} onclick={() => onready(draft)}>Ready</button>
  </div>
  <div class="information note">{@render children()}</div>
  {#if ownSetups.length > 0}
    <div class="own-setups">
      <button class="quiet" aria-expanded={areOwnSetupsShown} onclick={() => (areOwnSetupsShown = !areOwnSetupsShown)}>
        {areOwnSetupsShown ? 'Hide' : 'Show'} my earlier setups
      </button>
      {#if areOwnSetupsShown}
        <PastSetups
          label="My earlier setups"
          playerName={ownName}
          setups={ownSetups}
          {color}
          orientation={color}
          {library}
          savedSetups={setups}
        />
      {/if}
    </div>
  {/if}
  {#if isLibraryOpen}
    <div class="library" {@attach bringIntoView}>
      <SetupLibraryPanel
        {library}
        {setups}
        note={libraryNote}
        code={isComplete ? draft : undefined}
        barredKingFiles={barredFiles}
        onload={show}
        onchange={onlibrarychange}
      />
    </div>
  {/if}
  <div class="leaving">{@render footer?.()}</div>
{/snippet}

<main class="setup-screen">
  <OwnSetup
    {label}
    detail={context.color && `You play ${COLOR_NAMES[context.color]}`}
    {color}
    {draft}
    barredKingFiles={barredFiles}
    onchange={show}
    {above}
    {side}
  />
</main>

<style>
  .notes,
  .actions,
  .information,
  .own-setups {
    display: grid;
    gap: var(--button-gap);
  }

  .notes {
    gap: 4px;
  }

  .secondary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--button-gap);
  }

  .secondary button {
    padding-inline: 4px;
  }

  button[aria-expanded='true']:not(.quiet) {
    background: var(--raised);
  }

  .leaving {
    display: grid;
  }

  .notes:not(:has(p)),
  .leaving:empty {
    display: none;
  }

  @media (max-width: 800px) {
    .information,
    .own-setups,
    .library,
    .leaving {
      order: 1;
    }

    .library {
      scroll-margin-bottom: 150px;
    }

    /* Always within reach of the thumb. */
    .actions {
      position: sticky;
      bottom: 0;
      z-index: 2;
      order: 2;
      margin: auto calc(-1 * var(--page-margin)) 0;
      padding: 10px var(--page-margin) var(--page-margin);
      background: var(--page);
    }
  }
</style>
