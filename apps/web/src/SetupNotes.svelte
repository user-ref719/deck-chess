<script lang="ts">
  import type { SetupDraft } from './setupDraft.ts';
  import { setupNotes } from './setupText.ts';

  const { draft }: { draft: SetupDraft } = $props();
</script>

<div role="status">
  {#each setupNotes(draft) as note (note)}
    <p class="note">{note}</p>
  {/each}
</div>
