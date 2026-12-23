<script lang="ts">
  import type { HistoryEntry } from 'server/protocol';
  import { downloadPgn, pgnFileName } from './pgnFile.ts';
  import { allPgns } from './seriesText.ts';

  /** Puts all games together into one file. */
  const { games, label }: { games: readonly HistoryEntry[]; label: string } = $props();

  const download = (): void => {
    const pgn = allPgns(games);
    downloadPgn(pgnFileName(pgn, games.length === 1 ? '1-game' : `${games.length}-games`), pgn);
  };
</script>

<button onclick={download}>{label}</button>
