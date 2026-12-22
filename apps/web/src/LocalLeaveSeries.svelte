<script lang="ts">
  import type { PlayerNumber } from 'rules';
  import { LOCAL_NAMES } from './localPlay.ts';
  import Question from './Question.svelte';

  const { onleave }: { onleave: (player: PlayerNumber) => void } = $props();

  let isAsking = $state(false);
</script>

{#if isAsking}
  <Question
    question="Who leaves the whole series? The other player then wins it, whatever the score is."
    answers={([0, 1] as const).map(player => ({ label: `${LOCAL_NAMES[player]} leaves`, onchoose: () => onleave(player) }))}
    cancelLabel="Stay"
    oncancel={() => (isAsking = false)}
  />
{:else}
  <div class="buttons"><button class="danger" onclick={() => (isAsking = true)}>Leave the series</button></div>
{/if}
