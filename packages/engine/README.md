# Chess engine

[Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish) for the browser, with the castling rule of Deck Chess. The design is in Section 5.3 of `DESIGN.md`.

Fairy-Stockfish is © Fabian Fichter and the Stockfish developers; its `AUTHORS` file names them all. It is free software under the GNU General Public License, version 3 or later, and so is this modified version. The licence text is in `LICENSE` at the root of this repository.

| Path | What it is |
| --- | --- |
| `source/versions.sh` | The exact commit of Fairy-Stockfish and the exact compiler |
| `source/relative-castling.patch` | The castling rule, as the variant setting `relativeCastling` |
| `source/castling-rights-at-root.patch` | A correction to it: with both rooks on one side of the king, a search could otherwise start with the right of the wrong rook |
| `source/single-thread.patch` | Searching without threads, which GitHub Pages cannot offer |
| `source/browser.cpp` | Takes the place of the command line; everything that a page can ask the engine |
| `source/deckchess.ini` | The definition of the variant |
| `build.sh` | Fetches the source, applies the patches and compiles |
| `built/` | The result, which the site and the tests use |

These files together are the complete source of the engine on the site.

## Building it again

```
./build.sh
```

This needs Linux, git and Python 3, and downloads the compiler (about 300 MB) into `work/`. The result is always the same, byte for byte. The workflow "Engine" on GitHub does the same after every change in this folder and compares the result with `built/`.
