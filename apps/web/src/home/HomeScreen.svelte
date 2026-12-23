<script lang="ts">
  import BoardPicture from '../BoardPicture.svelte';
  import SiteHeader from '../SiteHeader.svelte';
  import NewGamePanel, { type NewGameProps } from './NewGamePanel.svelte';

  const props: NewGameProps = $props();
</script>

<svelte:head><title>Deck Chess</title></svelte:head>

<SiteHeader />
<main>
  <BoardPicture />
  <NewGamePanel {...props} />
</main>

<style>
  main {
    /* The rest of the height: header, margins and footer. */
    --board-size: min(var(--board-limit), 100vh - 144px, 100vw - var(--column) - var(--column-gap) - 2 * var(--page-margin));

    display: grid;
    grid-template-columns: var(--board-size) var(--column);
    gap: var(--column-gap);
    align-items: start;
    justify-content: center;
    padding: 16px var(--page-margin) 24px;
  }

  @media (max-width: 1023px) {
    main {
      grid-template-columns: minmax(0, var(--board-limit));
      gap: var(--group-gap);
    }
  }
</style>
