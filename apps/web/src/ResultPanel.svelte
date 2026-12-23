<script lang="ts">
  import type { Outcome } from 'rules';
  import type { HistoryEntry } from 'server/protocol';
  import type { Snippet } from 'svelte';
  import CopyPgnButtons from './CopyPgnButtons.svelte';
  import GameSetups from './GameSetups.svelte';
  import { endText, scoreText } from './gameText.ts';
  import type { PlayerNames } from './seriesText.ts';
  import type { SetupLibrary } from './setupLibrary.ts';

  interface Props {
    outcome: Outcome;
    /** What the result means for the person at this screen. */
    verdict?: string;
    pgn: string;
    library: SetupLibrary;
    games: readonly HistoryEntry[];
    names: PlayerNames;
    /** What comes next and the buttons for it. */
    next: Snippet;
    /** What the engine says about the game. */
    analysis: Snippet;
    /** Rarely used buttons at the bottom. */
    footer?: Snippet;
  }

  const { outcome, verdict = '', pgn, library, games, names, next, analysis, footer }: Props = $props();
</script>

<section class="panel">
  <div role="status">
    <strong>{scoreText(outcome)}</strong>
    <p>{endText(outcome)}{verdict && `. ${verdict}`}</p>
  </div>
  {@render next()}
  {@render analysis()}
  <GameSetups {library} {games} {names} />
  <CopyPgnButtons {pgn} {games} />
  {@render footer?.()}
</section>

<style>
  strong {
    display: block;
    font-size: var(--size-heading);
    line-height: 1.2;
  }
</style>
