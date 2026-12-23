<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { OfflineGame } from '../offlinePlay.ts';
  import Question from '../Question.svelte';

  interface Props {
    game: OfflineGame;
    isPlayersTurn: boolean;
    canTakeBack: boolean;
    hasEngineFailed: boolean;
    claiming: boolean;
    isSeries: boolean;
    ontakeback: () => void;
    onclaim: () => void;
    onresign: () => void;
    onretry: () => void;
    footer: Snippet;
  }

  const {
    game,
    isPlayersTurn,
    canTakeBack,
    hasEngineFailed,
    claiming,
    isSeries,
    ontakeback,
    onclaim,
    onresign,
    onretry,
    footer,
  }: Props = $props();

  let isResigning = $state(false);

  const claim = $derived(game.snapshot.claim);
  const canClaim = $derived(isPlayersTurn && (claim.forPosition || claim.moves.length > 0));
</script>

<section class="panel">
  <div class="status" role="status">
    {#if claiming}
      <p>Choose a highlighted piece and its move to claim the draw. Click anywhere else to cancel.</p>
    {:else if !hasEngineFailed}
      <p>{isPlayersTurn ? 'Your move' : 'The computer is thinking…'}</p>
    {/if}
  </div>
  {#if hasEngineFailed}
    <p class="failure" role="alert">The chess engine could not be loaded, so the computer cannot move.</p>
    <button class="active" onclick={onretry}>Try again</button>
  {/if}
  {#if isResigning}
    <Question
      question="Do you really want to resign{isSeries ? ' this game' : ''}?"
      answers={[{ label: 'Yes, resign', onchoose: onresign }]}
      cancelLabel="Keep playing"
      oncancel={() => (isResigning = false)}
    />
  {:else}
    <div class="buttons">
      <button disabled={!canTakeBack} onclick={ontakeback}>Take back</button>
      <button data-claim-draw class={{ active: claiming }} disabled={!canClaim} onclick={onclaim}>Claim draw</button>
      <button onclick={() => (isResigning = true)}>Resign</button>
    </div>
  {/if}
  {@render footer()}
</section>

<style>
  .buttons {
    grid-template-columns: repeat(3, 1fr);
  }

  .buttons button {
    padding-inline: 0.2rem;
  }

  .failure {
    margin: 0;
    padding: 0 1rem 0.7rem;
  }
</style>
