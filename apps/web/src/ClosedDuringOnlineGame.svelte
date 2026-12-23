<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte';
  import type { LiveGames } from './analysis/liveGames.ts';
  import { roomAddress } from './pageAddress.ts';
  import SiteHeader from './SiteHeader.svelte';

  /** Hides everything that runs a chess engine while an online game is running in this browser (Section 4.3 of DESIGN.md). */
  interface Props {
    liveGames: LiveGames;
    title: string;
    /** What is closed and what happens after the game. */
    text: string;
    children: Snippet;
  }

  const { liveGames, title, text, children }: Props = $props();

  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  let runningRoom = $state(liveGames.runningRoom);
  // svelte-ignore state_referenced_locally
  onDestroy(liveGames.subscribe(() => (runningRoom = liveGames.runningRoom)));
</script>

{#if runningRoom !== undefined}
  <SiteHeader />
  <main class="sheet panel">
    <h1>{title}</h1>
    <p role="status">You are playing an online game in this browser. {text}</p>
    <a class="button" href={roomAddress(runningRoom)}>Back to the game</a>
  </main>
{:else}
  {@render children()}
{/if}
