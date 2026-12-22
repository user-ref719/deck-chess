<script lang="ts">
  import Question from '../Question.svelte';

  interface Props {
    opponentName: string;
    /** Whether the server can be reached now. */
    isLinked: boolean;
    onleave: () => void;
  }

  const { opponentName, isLinked, onleave }: Props = $props();

  let isAsking = $state(false);

  const leave = (): void => {
    isAsking = false;
    onleave();
  };
</script>

{#if isAsking}
  <Question
    question="Leave the whole series? {opponentName} then wins it, whatever the score is."
    answers={[{ label: 'Yes, leave', onchoose: leave }]}
    cancelLabel="Stay"
    oncancel={() => (isAsking = false)}
    disabled={!isLinked}
  />
{:else}
  <div class="buttons"><button class="danger" onclick={() => (isAsking = true)}>Leave the series</button></div>
{/if}
