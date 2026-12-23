<script lang="ts">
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

<main class="card panel">
  <h1>Analysis board</h1>
  {#if isLinkBroken}<p class="error" role="alert">This link is damaged. You can open a position by hand.</p>{/if}
  <form autocomplete="off" onsubmit={submitSetups}>
    <h2>Two setups</h2>
    <label>
      White
      <input placeholder="RNBQKBNR" autocapitalize="characters" spellcheck="false" bind:value={white} />
    </label>
    <label>
      Black
      <input placeholder="RNBQKBNR" autocapitalize="characters" spellcheck="false" bind:value={black} />
    </label>
    <p class="hint">Both are written from the a-file to the h-file.</p>
    <p class="error" role="alert">{setupsProblem}</p>
    <button class="active" disabled={!white.trim() || !black.trim()}>Open the setups</button>
  </form>
  <form autocomplete="off" onsubmit={submitText}>
    <h2>FEN or PGN</h2>
    <textarea rows="5" aria-label="FEN or PGN" placeholder="Paste a position (FEN) or a game (PGN)" spellcheck="false" bind:value={text}
    ></textarea>
    <p class="error" role="alert">{textProblem}</p>
    <button class="active" disabled={!text.trim()}>Open the position or game</button>
  </form>
</main>

<style>
  form {
    display: grid;
    gap: 0.6rem;
    padding-top: 1rem;
  }

  form + form {
    margin-top: 1.5rem;
    border-top: 1px solid var(--line);
  }

  h2 {
    margin: 0;
    font-size: 1.05rem;
  }

  label {
    display: grid;
    grid-template-columns: 4rem 1fr;
    align-items: center;
  }

  form p {
    margin: 0;
  }

  .error:empty {
    display: none;
  }

  textarea {
    padding: 0.5rem 0.6rem;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--page);
    color: inherit;
    /* Phones zoom into fields with smaller text. */
    font: inherit;
    resize: vertical;
  }
</style>
