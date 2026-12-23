<script lang="ts">
  import type { SetupDraft } from './setupDraft.ts';
  import { setupNotes } from './setupText.ts';

  const { draft }: { draft: SetupDraft } = $props();
</script>

<div role="status">
  {#each setupNotes(draft) as note (note)}
    <p>{note}</p>
  {/each}
</div>

<style>
  div {
    color: var(--dim);
    font-size: 0.85rem;
  }

  p {
    margin: 0.6rem 1rem;
  }
</style>
