<script lang="ts">
  import type { Color } from 'rules';
  import GameScreen from './GameScreen.svelte';
  import { LocalGame } from './localGame.ts';
  import { LocalSetupPhase } from './localSetupPhase.ts';
  import { browserStorage, SetupLibrary } from './setupLibrary.ts';
  import SetupScreen from './SetupScreen.svelte';

  const library = new SetupLibrary(browserStorage());

  let setupPhase = $state.raw(new LocalSetupPhase(library));
  let builder = $state<Color>('white');
  let localGame = $state.raw<LocalGame>();

  /** On phones the pressed button may be far below the board. */
  const showTopOfPage = (): void => window.scrollTo(0, 0);

  const openSetup = (): void => {
    setupPhase = new LocalSetupPhase(library);
    builder = 'white';
    localGame = undefined;
    showTopOfPage();
  };

  const submitSetup = (code: string): void => {
    const start = setupPhase.submit(code);
    builder = setupPhase.color;
    if (start) localGame = new LocalGame(start);
    showTopOfPage();
  };
</script>

<main>
  {#if localGame}
    <GameScreen {localGame} onnewgame={openSetup} />
  {:else}
    <!-- A new screen for each player, so that nothing the first one did can stay visible. -->
    {#key builder}
      <SetupScreen {library} {setupPhase} color={builder} onready={submitSetup} />
    {/key}
  {/if}
</main>

<footer>
  Deck Chess is free software under the GPL (<a href="https://github.com/user-ref719/deck-chess">source code</a>).
  Board: <a href="https://github.com/lichess-org/chessground">Chessground</a> by Lichess, GPL-3.0-or-later.
  Pieces: cburnett by Colin M.L. Burnett, GPL-2.0-or-later.
</footer>

<style>
  main {
    --board-size: min(100vh - 7rem, 100vw - 24rem);

    display: grid;
    grid-template-columns: var(--board-size) 19rem;
    gap: 1.5rem;
    justify-content: center;
    padding: 1.5rem 1.5rem 0;
  }

  footer {
    padding: 1.8rem 1.2rem 1.2rem;
    color: var(--dim);
    font-size: 0.8rem;
    text-align: center;
  }

  @media (max-width: 800px) {
    main {
      --board-size: 100vw;

      grid-template-columns: 100%;
      gap: 0.5rem;
      padding: 0;
      /* A piece may be dragged past the edge of the screen. */
      overflow-x: clip;
    }
  }
</style>
