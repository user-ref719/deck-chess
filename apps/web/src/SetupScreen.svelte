<script lang="ts">
  import { CLASSICAL_SETUP, isValidSetupCode, randomSetupCode } from 'rules';
  import { type Snippet, untrack } from 'svelte';
  import PastSetups from './PastSetups.svelte';
  import { filesText, kingRuleText } from './seriesText.ts';
  import SaveSetupButton from './SaveSetupButton.svelte';
  import SetupBoard from './SetupBoard.svelte';
  import type { SetupContext } from './setupContext.ts';
  import { isKingOn, type SetupDraft } from './setupDraft.ts';
  import type { SavedSetup, SetupLibrary } from './setupLibrary.ts';
  import SetupLibraryPanel from './SetupLibraryPanel.svelte';
  import SetupNotes from './SetupNotes.svelte';

  interface Props {
    library: SetupLibrary;
    /** The saved setups that may be shown now. */
    savedSetups: () => readonly SavedSetup[];
    libraryNote?: string | undefined;
    context: SetupContext;
    /** Also the name under which the own earlier setups are saved. */
    ownName: string;
    opponentName: string;
    onready: (code: string) => void;
    onlibrarychange?: () => void;
    /** Whose turn it is to build and what happens next. */
    children: Snippet;
    /** Rarely used buttons at the bottom. */
    footer?: Snippet;
  }

  const { library, savedSetups, libraryNote, context, ownName, opponentName, onready, onlibrarychange, children, footer }: Props =
    $props();

  // Read only once: a message from the server must not undo what the player has built.
  let draft = $state<SetupDraft>(untrack(() => context.firstDraft));
  let isLibraryOpen = $state(false);
  let areOwnSetupsShown = $state(false);

  const setups = $derived(savedSetups());
  const color = $derived(context.color ?? 'white');
  const opponentColor = $derived(color === 'white' ? 'black' : 'white');
  const { barredFiles, opponentBarredFiles, ownSetups, opponentSetups } = $derived(context);
  const isComplete = $derived(isValidSetupCode(draft) && !isKingOn(draft, barredFiles));
  const kingRule = $derived(kingRuleText(barredFiles));

  const show = (next: SetupDraft): void => {
    draft = next;
  };
</script>

<div class="builder">
  {#if opponentSetups.length > 0}
    <p>
      {opponentName}’s earlier setups{#if opponentBarredFiles.length > 0}. King used on {filesText(opponentBarredFiles)}{/if}
    </p>
    <PastSetups
      label="Earlier setups of {opponentName}"
      setups={opponentSetups}
      color={opponentColor}
      orientation={color}
      place="aboveBoard"
    >
      {#snippet action({ code, gameNumber })}
        <SaveSetupButton {library} {setups} {code} playerName={opponentName} {gameNumber} />
      {/snippet}
    </PastSetups>
  {/if}
  <SetupBoard {color} {draft} barredKingFiles={barredFiles} onchange={show} />
  {#if ownSetups.length > 0}
    <button aria-expanded={areOwnSetupsShown} onclick={() => (areOwnSetupsShown = !areOwnSetupsShown)}>
      {areOwnSetupsShown ? 'Hide' : 'Show'} my earlier setups
    </button>
    {#if areOwnSetupsShown}
      <PastSetups label="My earlier setups" setups={ownSetups} {color} orientation={color} place="belowBoard">
        {#snippet action({ code, gameNumber })}
          <SaveSetupButton {library} {setups} {code} playerName={ownName} {gameNumber} />
        {/snippet}
      </PastSetups>
    {/if}
  {/if}
</div>

<section class="panel">
  <div class="status">
    {@render children()}
  </div>
  {#if kingRule}<p class="king-rule">{kingRule}</p>{/if}
  <div class="buttons">
    <button onclick={() => show(randomSetupCode(Math.random, barredFiles))}>Random</button>
    <button disabled={isKingOn(CLASSICAL_SETUP, barredFiles)} onclick={() => show(CLASSICAL_SETUP)}>Classical</button>
    <button aria-expanded={isLibraryOpen} onclick={() => (isLibraryOpen = !isLibraryOpen)}>Saved setups</button>
    <button class="active" disabled={!isComplete} onclick={() => onready(draft)}>Ready</button>
  </div>
  <SetupNotes {draft} />
  {#if isLibraryOpen}
    <SetupLibraryPanel
      {library}
      {setups}
      note={libraryNote}
      code={isComplete ? draft : undefined}
      barredKingFiles={barredFiles}
      onload={show}
      onchange={onlibrarychange}
    />
  {/if}
  {@render footer?.()}
</section>

<style>
  .panel {
    align-self: start;
  }

  .status {
    font-size: 0.9rem;
  }

  .builder > p {
    margin: 0;
    padding: 0.4rem 0.5rem;
    font-size: 0.85rem;
  }

  .builder > button {
    width: 100%;
    margin: 0.4rem 0;
    padding: 0.6rem;
    border: 0;
    background: none;
    color: var(--accent);
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .king-rule {
    margin: 0;
    padding: 0 1rem 0.7rem;
    color: #e0a35c;
    font-size: 0.85rem;
  }

  button[aria-expanded='true'] {
    background: var(--raised);
  }
</style>
