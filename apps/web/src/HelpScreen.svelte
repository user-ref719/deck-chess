<script lang="ts">
  import CastlingExample from './CastlingExample.svelte';
  import { HOME_ADDRESS } from './pageAddress.ts';
  import { KING_RULE } from './seriesText.ts';
  import SetupStrip from './SetupStrip.svelte';
  import SiteHeader from './SiteHeader.svelte';
  import SquareRow from './SquareRow.svelte';

  /** The address of the invitation from which somebody has come here, if there is one. */
  const { invitation }: { invitation?: string | undefined } = $props();

  const CARDS = Array<string>(8).fill('card');
</script>

<svelte:head><title>How to play – Deck Chess</title></svelte:head>

<SiteHeader current="help" />
<main class="sheet panel">
  <h1>How to play</h1>
  <p>Deck Chess is chess with a secret: you decide how your pieces stand at the start. After that the rules are the usual ones, except for castling.</p>

  <h2>1. Build your setup</h2>
  <SetupStrip code="NRKBBQRN" color="white" />
  <p>
    Put your king, queen, rooks, bishops and knights on your back rank in any order. Drag them, or press a piece and then a
    square. The pawns stand where they always do.
  </p>

  <h2>2. Both setups are revealed</h2>
  <div class="cards" role="img" aria-label="Eight face-down cards"><SquareRow squares={CARDS} isFirstLight /></div>
  <p>
    Until both players are ready, nobody sees what the other one is building. Then both setups are turned over at the same
    moment. Online you have 10 seconds to look at them before White’s clock starts.
  </p>

  <h2>3. Castling</h2>
  <p>
    The king moves two squares towards a rook, and the rook jumps over it to the square next to it. That works wherever the two
    stand:
  </p>
  <div class="examples">
    <CastlingExample before="....K..R" after=".....RK." text="King e1, rook h1: the king goes to g1, the rook to f1." />
    <CastlingExample before=".K....R." after="..RK...." text="King b1, rook g1: the king goes to d1, the rook to c1." />
  </div>
  <p>
    There must be at least two squares between them, all of them empty. Neither may have moved before, and the king may not
    stand in check or pass or reach an attacked square. Select your king during a game, and the board shows where you can castle.
  </p>

  <h2>4. A series of games</h2>
  <p>
    Play 4, 6 or 8 games in a row. A win is worth 1 point, a draw ½, and the colours alternate. From the second game on you
    see what your opponent has played before.
  </p>
  <p><strong>The king rule:</strong> {KING_RULE} So one good setup is not enough; you need a whole deck of them.</p>
  <p>In free play there is no king rule, and you can play as many rematches as you like.</p>

  <a class="button" href={invitation ?? HOME_ADDRESS}>{invitation ? 'Back to the invitation' : 'Set up a game'}</a>
</main>

<style>
  h2 {
    margin-top: 6px;
  }

  .cards {
    overflow: hidden;
    border-radius: var(--radius-board);
  }

  .examples {
    display: grid;
    gap: var(--group-gap);
  }
</style>
