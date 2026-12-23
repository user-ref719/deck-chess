<script lang="ts">
  import { HOME_ADDRESS, type LinkedPage, pageAddress } from './pageAddress.ts';

  /** Stands on every screen without a board. The corner belongs to the sound switch. */
  const { current }: { current?: LinkedPage | undefined } = $props();

  const LINKS: readonly { page: LinkedPage; text: string }[] = [
    { page: 'decks', text: 'My decks' },
    { page: 'analysis', text: 'Analysis board' },
  ];
</script>

<header class="site-header">
  <a class="name" href={HOME_ADDRESS}>Deck Chess</a>
  <nav aria-label="Pages">
    {#each LINKS as { page, text } (page)}
      <a href={pageAddress(page)} aria-current={page === current ? 'page' : undefined}>{text}</a>
    {/each}
  </nav>
</header>

<style>
  header,
  nav {
    display: flex;
    align-items: center;
    column-gap: 28px;
  }

  header {
    padding: 8px calc(var(--page-margin) + var(--touch)) 8px var(--page-margin);
  }

  a {
    display: flex;
    align-items: center;
    min-width: var(--touch);
    min-height: var(--touch);
    color: var(--text-2);
    font-size: var(--size-option);
    line-height: 1.2;
    text-decoration: none;
    white-space: nowrap;
  }

  a:hover,
  a[aria-current] {
    color: var(--text);
  }

  a[aria-current] {
    font-weight: 600;
  }

  .name {
    color: var(--text);
    font-size: var(--size-main);
    font-weight: 700;
  }

  @media (max-width: 800px) {
    header,
    nav {
      column-gap: 18px;
    }
  }
</style>
