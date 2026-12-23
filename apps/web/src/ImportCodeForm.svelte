<script lang="ts">
  import { INVALID_CODE_MESSAGE, readSetupCode } from './setupText.ts';

  interface Props {
    label: string;
    /** Why a valid setup cannot be taken, if there is a reason. */
    objection?: (code: string) => string | undefined;
    onimport: (code: string) => void;
  }

  const { label, objection, onimport }: Props = $props();

  let pastedCode = $state('');
  let error = $state('');

  const importCode = (event: SubmitEvent): void => {
    event.preventDefault();
    const code = readSetupCode(pastedCode);
    error = code ? (objection?.(code) ?? '') : INVALID_CODE_MESSAGE;
    if (!code || error) return;
    pastedCode = '';
    onimport(code);
  };
</script>

<form class="group" autocomplete="off" onsubmit={importCode}>
  <div class="line">
    <input
      aria-label="Setup code to import"
      placeholder="Paste a setup code"
      autocapitalize="characters"
      spellcheck="false"
      aria-invalid={error !== ''}
      bind:value={pastedCode}
      oninput={() => (error = '')}
    />
    <button disabled={!pastedCode.trim()}>{label}</button>
  </div>
  <p class="error" role="alert">{error}</p>
</form>

<style>
  .line {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--button-gap);
    align-items: center;
  }
</style>
