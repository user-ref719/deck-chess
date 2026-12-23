<script lang="ts">
  let { name = $bindable() }: { name: string } = $props();

  /** The server accepts no longer ones. */
  const MAX_NAME_LENGTH = 30;
</script>

<label class="group">
  <span class="label">Your name</span>
  <input maxlength={MAX_NAME_LENGTH} autocomplete="nickname" required bind:value={name} />
</label>
