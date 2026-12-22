<script lang="ts">
  import type { HistoryEntry } from 'server/protocol';
  import CopyButton from './CopyButton.svelte';
  import { allPgns } from './seriesText.ts';

  /** Without `pgn` only all games together can be copied. */
  const { pgn, games }: { pgn?: string; games: readonly HistoryEntry[] } = $props();
</script>

{#if pgn || games.length > 0}
  <div class="buttons">
    {#if pgn}<CopyButton text={pgn} label="Copy PGN" />{/if}
    {#if games.length > (pgn ? 1 : 0)}<CopyButton text={allPgns(games)} label="Copy all PGNs" />{/if}
  </div>
{/if}
