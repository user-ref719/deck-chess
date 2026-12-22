<script lang="ts">
  import LeaveSeries from '../LeaveSeries.svelte';

  interface Props {
    opponentName: string;
    /** Whether the server can be reached now. */
    isLinked: boolean;
    onleave: () => void;
  }

  const { opponentName, isLinked, onleave }: Props = $props();
</script>

<LeaveSeries
  question="Leave the whole series? {opponentName} then wins it, whatever the score is."
  answers={[{ label: 'Yes, leave', onchoose: onleave }]}
  disabled={!isLinked}
/>
