<script module lang="ts">
  export interface Answer {
    label: string;
    onchoose: () => void;
  }
</script>

<script lang="ts">
  interface Props {
    question: string;
    /** The answers that do something. */
    answers: readonly Answer[];
    /** The answer that does nothing. */
    cancelLabel: string;
    oncancel: () => void;
    disabled?: boolean;
  }

  const { question, answers, cancelLabel, oncancel, disabled = false }: Props = $props();
</script>

<div class="question" role="group" aria-label={question}>
  <p>{question}</p>
  <div class="buttons">
    {#each answers as { label, onchoose } (label)}
      <button type="button" {disabled} onclick={onchoose}>{label}</button>
    {/each}
    <button type="button" class="cancel" onclick={oncancel}>{cancelLabel}</button>
  </div>
</div>

<style>
  .question {
    display: grid;
    gap: var(--button-gap);
  }

  /* With two answers it stands alone in the second row. */
  .cancel:nth-child(3) {
    grid-column: 1 / -1;
  }
</style>
