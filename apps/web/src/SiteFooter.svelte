<script lang="ts">
  import { HOME_ADDRESS, pageAddress } from './pageAddress.ts';

  const { isHome }: { isHome: boolean } = $props();
</script>

<footer>
  <span>Free software, GPL-3.0. <a href={pageAddress('credits')}>Source and credits</a></span>
  <!-- Screens with a board have no header, so this is their way back. -->
  {#if !isHome}<a href={HOME_ADDRESS}>Start page</a>{/if}
</footer>

<style>
  footer {
    display: flex;
    gap: 16px;
    justify-content: space-between;
    margin-top: auto;
    padding: 10px var(--page-margin) 14px;
    color: var(--label);
    font-size: var(--size-small);
  }

  a {
    /* Higher than it looks, so that it is easy to hit. */
    margin: -15px 0;
    padding: 15px 0;
    color: inherit;
  }
</style>
