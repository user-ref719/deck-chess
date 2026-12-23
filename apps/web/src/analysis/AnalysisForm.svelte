<script lang="ts">
  import SiteHeader from '../SiteHeader.svelte';
  import { type Opening, openSetups, openText } from './boardOpening.ts';
  import { Variations } from './variations.ts';

  interface Props {
    /** Whether the page was opened with a link that cannot be read. */
    isLinkBroken: boolean;
    onopen: (variations: Variations) => void;
  }

  const { isLinkBroken, onopen }: Props = $props();

  let white = $state('');
  let black = $state('');
  let text = $state('');
  let setupsProblem = $state('');
  let textProblem = $state('');

  /** Returns what is wrong, if anything is. */
  const open = (opening: Opening): string => {
    if ('problem' in opening) return opening.problem;
    // A game is looked at from its beginning.
    onopen(new Variations(opening.start, opening.moves, 0));
    return '';
  };

  const submitSetups = (event: SubmitEvent): void => {
    event.preventDefault();
    setupsProblem = open(openSetups(white, black));
  };

  const submitText = (event: SubmitEvent): void => {
    event.preventDefault();
    textProblem = open(openText(text));
  };
</script>

<SiteHeader current="analysis" />
<main class="sheet panel">
  <h1>Analysis board</h1>
  <p class="note">Try out moves for both sides with the help of a chess engine.</p>
  {#if isLinkBroken}<p class="error" role="alert">This link is damaged. You can open a position by hand.</p>{/if}
  <form class="section" autocomplete="off" onsubmit={submitSetups}>
    <h2>Two setups</h2>
    <label>
      White
      <input placeholder="RNBQKBNR" autocapitalize="characters" spellcheck="false" bind:value={white} />
    </label>
    <label>
      Black
      <input placeholder="RNBQKBNR" autocapitalize="characters" spellcheck="false" bind:value={black} />
    </label>
    <p class="note">Both are written from the a-file to the h-file.</p>
    <p class="error" role="alert">{setupsProblem}</p>
    <button class="main" disabled={!white.trim() || !black.trim()}>Open the setups</button>
  </form>
  <form class="section" autocomplete="off" onsubmit={submitText}>
    <h2>FEN or PGN</h2>
    <textarea rows="5" aria-label="FEN or PGN" placeholder="Paste a position (FEN) or a game (PGN)" spellcheck="false" bind:value={text}
    ></textarea>
    <p class="error" role="alert">{textProblem}</p>
    <button disabled={!text.trim()}>Open the position or game</button>
  </form>
</main>

<style>
  form {
    display: grid;
    gap: var(--button-gap);
  }

  label {
    display: grid;
    grid-template-columns: 56px 1fr;
    align-items: center;
  }
</style>
