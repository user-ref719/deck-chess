<script lang="ts">
  import type { HistoryEntry } from 'server/protocol';
  import CopyButton from './CopyButton.svelte';
  import DownloadGamesButton from './DownloadGamesButton.svelte';
  import { downloadPgn, pgnFileName } from './pgnFile.ts';
  import { allPgns } from './seriesText.ts';

  /** Without `pgn` only all games together can be copied and downloaded. */
  const { pgn, games }: { pgn?: string; games: readonly HistoryEntry[] } = $props();

  const gameNumber = $derived(games.findLastIndex(game => game.pgn === pgn) + 1);
</script>

{#if pgn || games.length > 0}
  <div class="buttons">
    {#if pgn}
      <CopyButton text={pgn} label="Copy PGN" />
      <button onclick={() => downloadPgn(pgnFileName(pgn, `game-${gameNumber || 1}`), pgn)}>Download PGN</button>
    {/if}
    {#if games.length > (pgn ? 1 : 0)}
      <CopyButton text={allPgns(games)} label="Copy all PGNs" />
      <DownloadGamesButton {games} label="Download all" />
    {/if}
  </div>
{/if}
