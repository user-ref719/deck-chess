<script lang="ts">
  import { type Judgement, JUDGEMENT_SIGNS } from './reviewedGame.ts';

  const { judgement }: { judgement: Judgement } = $props();
</script>

<b class={judgement} title={judgement === 'blunder' ? 'Blunder' : 'Mistake'}>{JUDGEMENT_SIGNS[judgement]}</b>

<style>
  .mistake {
    color: var(--mistake);
  }

  .blunder {
    color: var(--blunder);
  }

  /* On the light background of the shown move. */
  :global([aria-current]) b {
    color: inherit;
  }
</style>
