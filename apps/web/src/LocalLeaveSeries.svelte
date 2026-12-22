<script lang="ts">
  import type { PlayerNumber } from 'rules';
  import LeaveSeries from './LeaveSeries.svelte';
  import { LOCAL_NAMES } from './localPlay.ts';

  const { onleave }: { onleave: (player: PlayerNumber) => void } = $props();
</script>

<LeaveSeries
  question="Who leaves the whole series? The other player then wins it, whatever the score is."
  answers={([0, 1] as const).map(player => ({ label: `${LOCAL_NAMES[player]} leaves`, onchoose: () => onleave(player) }))}
/>
