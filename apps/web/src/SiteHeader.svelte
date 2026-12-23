<script lang="ts">
  import { HOME_ADDRESS, type LinkedPage, pageAddress } from './pageAddress.ts';

  /** Stands on every screen without a board. The corner belongs to the sound switch. */
  interface Props {
    current?: LinkedPage | undefined;
    /** Where "How to play" leads, if there has to be a way back from there. */
    helpAddress?: string;
  }

  const { current, helpAddress = pageAddress('help') }: Props = $props();

  const LINKS: readonly { page: LinkedPage; text: string }[] = [
    { page: 'help', text: 'How to play' },
    { page: 'decks', text: 'My decks' },
    { page: 'analysis', text: 'Analysis board' },
  ];
</script>

<header class="site-header">
  <a class="name" href={HOME_ADDRESS}>Deck Chess</a>
  <nav aria-label="Pages">
    {#each LINKS as { page, text } (page)}
      <a href={page === 'help' ? helpAddress : pageAddress(page)} aria-current={page === current ? 'page' : undefined}>{text}</a>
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

  /* The links do not fit next to the name. */
  @media (max-width: 480px) {
    header {
      flex-wrap: wrap;
      padding: 8px var(--page-margin) 0;
    }

    .name {
      flex: 1 0 100%;
    }

    nav {
      margin-top: -8px;
    }
  }
</style>
