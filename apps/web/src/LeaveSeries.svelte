<script lang="ts">
  import Question, { type Answer } from './Question.svelte';

  interface Props {
    question: string;
    answers: readonly Answer[];
    disabled?: boolean;
  }

  const { question, answers, disabled = false }: Props = $props();

  let isAsking = $state(false);

  const choose = (answer: Answer): void => {
    isAsking = false;
    answer.onchoose();
  };
</script>

{#if isAsking}
  <Question
    {question}
    answers={answers.map(answer => ({ ...answer, onchoose: () => choose(answer) }))}
    cancelLabel="Stay"
    oncancel={() => (isAsking = false)}
    {disabled}
  />
{:else}
  <div class="buttons"><button class="danger" onclick={() => (isAsking = true)}>Leave the series</button></div>
{/if}
