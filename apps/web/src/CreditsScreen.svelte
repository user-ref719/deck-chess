<script lang="ts">
  import SiteHeader from './SiteHeader.svelte';

  const SOURCE = 'https://github.com/user-ref719/deck-chess';
</script>

<svelte:head><title>Source and credits – Deck Chess</title></svelte:head>

<SiteHeader current="credits" />
<main class="sheet panel">
  <h1>Source and credits</h1>
  <p>
    Deck Chess is free software under the <a href="{SOURCE}/blob/main/LICENSE">GNU General Public License, version 3</a> or
    later. Everybody may use, study, change and share it. This is its <a href={SOURCE}>source code</a>.
  </p>
  <h2>Parts by others</h2>
  <dl>
    <dt>Board</dt>
    <dd><a href="https://github.com/lichess-org/chessground">Chessground</a> by Lichess, GPL-3.0-or-later.</dd>
    <dt>Pieces</dt>
    <dd>cburnett by Colin M.L. Burnett, GPL-2.0-or-later.</dd>
    <dt>Rules</dt>
    <dd><a href="https://github.com/niklasf/chessops">chessops</a> by Niklas Fiekas, GPL-3.0-or-later.</dd>
    <dt>Engine</dt>
    <dd>
      <a href="https://github.com/fairy-stockfish/Fairy-Stockfish">Fairy-Stockfish</a>, GPL-3.0
      (<a href="{SOURCE}/tree/main/packages/engine">exact source, changes and build script</a>).
    </dd>
    <dt>Sounds</dt>
    <dd>
      JJTaynos and Kenney, CC0; PyChess, GPL-3.0
      (<a href="{SOURCE}/blob/main/apps/web/src/sounds/CREDITS.md">each file with its origin and changes</a>).
    </dd>
    <dt>Font</dt>
    <dd>
      <a href="https://github.com/erikdkennedy/figtree">Figtree</a>, copyright 2022 The Figtree Project Authors, SIL Open Font
      License 1.1 (<a href="{SOURCE}/blob/main/apps/web/src/fonts/OFL.txt">licence text</a>).
    </dd>
  </dl>
</main>

<style>
  dl {
    display: grid;
    gap: 4px;
    margin: 0;
  }

  dt {
    color: var(--label);
    font-size: var(--size-label);
  }

  dd {
    margin: 0 0 10px;
  }
</style>
