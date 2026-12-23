<script lang="ts">
  import { copyText } from './copyText.ts';

  interface Props {
    text: string;
    label: string;
    /** Whether copying is the main thing to do on this screen. */
    isMain?: boolean;
  }

  const { text, label, isMain = false }: Props = $props();

  let outcome = $state<'copied' | 'blocked'>();

  // Another text has not been copied yet.
  $effect.pre(() => {
    void text;
    outcome = undefined;
  });

  const copy = async (): Promise<void> => {
    outcome = (await copyText(text)) ? 'copied' : 'blocked';
  };
</script>

<button class={{ active: isMain }} onclick={copy}>{outcome === 'copied' ? 'Copied ✓' : label}</button>
{#if outcome === 'blocked'}
  <p role="alert">The browser blocked copying. Select the text and copy it by hand:</p>
  <textarea readonly rows="3" aria-label={label} onfocus={event => event.currentTarget.select()}>{text}</textarea>
{/if}

<style>
  /* Below the buttons, if they stand in a grid. */
  p,
  textarea {
    grid-column: 1 / -1;
  }

  p {
    margin: 0.6rem 1rem;
    font-size: 0.85rem;
  }

  textarea {
    margin: 0 1rem 0.8rem;
    background: var(--page);
    color: inherit;
  }
</style>
