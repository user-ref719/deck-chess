<script lang="ts" generics="Value extends string | number">
  interface Props {
    legend: string;
    name: string;
    choices: readonly { value: Value; label: string }[];
    value: Value;
  }

  let { legend, name, choices, value = $bindable() }: Props = $props();
</script>

<fieldset>
  <legend>{legend}</legend>
  <div class="tiles" style:--columns={Math.min(choices.length, 3)}>
    {#each choices as choice (choice.value)}
      <label>
        <input type="radio" {name} value={choice.value} bind:group={value} />
        {choice.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 0.5rem;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(var(--columns), 1fr);
    gap: 0.5rem;
  }

  label {
    position: relative;
    padding: 0.8rem 0;
    border: 1px solid var(--line);
    border-radius: 3px;
    text-align: center;
    cursor: pointer;
  }

  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  label:has(:checked) {
    border-color: var(--accent);
    background: var(--accent);
    color: #fff;
  }

  label:has(:focus-visible) {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
</style>
