<script lang="ts">
  import type { Outcome } from 'rules';
  import type { HistoryEntry } from 'server/protocol';
  import type { Snippet } from 'svelte';
  import CopyPgnButtons from './CopyPgnButtons.svelte';
  import { endText, scoreText } from './gameText.ts';

  interface Props {
    outcome: Outcome;
    /** What the result means for the person at this screen. */
    verdict?: string;
    pgn: string;
    games: readonly HistoryEntry[];
    /** What comes next and the buttons for it. */
    next: Snippet;
    /** Rarely used buttons at the bottom. */
    footer?: Snippet;
  }

  const { outcome, verdict = '', pgn, games, next, footer }: Props = $props();
</script>

<section class="panel">
  <div class="status" role="status">
    <strong>{scoreText(outcome)}</strong>
    <p>{endText(outcome)}{verdict && `. ${verdict}`}</p>
  </div>
  {@render next()}
  <CopyPgnButtons {pgn} {games} />
  {@render footer?.()}
</section>
