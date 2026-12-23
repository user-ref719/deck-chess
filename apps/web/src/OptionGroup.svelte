<script lang="ts" generics="Value extends string | number">
  interface Choice {
    value: Value;
    label: string;
    /** What screen readers say if the label alone is too short. */
    fullLabel?: string;
    disabled?: boolean;
  }

  interface Props {
    label: string;
    name: string;
    choices: readonly Choice[];
    /** How many options stand in a row. */
    columns: number;
    value: Value;
    /** What the chosen option means, next to the label. */
    detail?: string;
  }

  let { label, name, choices, columns, value = $bindable(), detail }: Props = $props();
</script>

<fieldset>
  <legend class="label"><span>{label}</span>{#if detail}<strong>{detail}</strong>{/if}</legend>
  <div style:--columns={columns}>
    {#each choices as choice (choice.value)}
      <label>
        <input type="radio" {name} value={choice.value} aria-label={choice.fullLabel} disabled={choice.disabled} bind:group={value} />
        {choice.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    display: flex;
    justify-content: space-between;
    width: 100%;
    margin-bottom: var(--label-gap);
    padding: 0;
  }

  strong {
    color: var(--text);
    font-weight: 600;
  }

  div {
    display: grid;
    grid-template-columns: repeat(var(--columns), 1fr);
    gap: var(--option-gap);
  }

  label {
    position: relative;
    display: grid;
    place-items: center;
    height: var(--touch);
    border-radius: var(--radius-control);
    background: var(--raised);
    font-size: var(--size-option);
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
  }

  label:hover {
    background: var(--raised-hover);
  }

  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  label:has(:checked) {
    background: var(--selected);
    color: var(--on-selected);
  }

  label:has(:disabled) {
    background: none;
    color: var(--label);
    cursor: default;
  }

  label:has(:focus-visible) {
    outline: 3px solid var(--selected);
    outline-offset: 3px;
  }
</style>
