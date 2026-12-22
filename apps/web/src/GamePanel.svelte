<script lang="ts">
  import { endText, scoreText, turnText } from './gameText.ts';
  import type { GameSnapshot } from './localGame.ts';
  import MoveList from './MoveList.svelte';

  interface Props {
    game: GameSnapshot;
    claiming: boolean;
    onclaim: () => void;
    onnewgame: () => void;
  }

  const { game, claiming, onclaim, onnewgame }: Props = $props();

  const canClaim = $derived(game.claim.forPosition || game.claim.moves.length > 0);
</script>

<section>
  <div class="status" role="status">
    {#if game.end}
      <strong>{scoreText(game.end)}</strong>
      {endText(game.end)}
    {:else if claiming}
      Choose a highlighted piece and its move to claim the draw. Click anywhere else to cancel.
    {:else}
      {turnText(game.position.turn)}
    {/if}
  </div>
  <MoveList sans={game.sans} />
  <div class="buttons">
    <button data-claim-draw class={{ active: claiming }} disabled={!canClaim} onclick={onclaim}>
      {canClaim ? 'Claim draw' : 'Draw'}
    </button>
    <button onclick={onnewgame}>New game</button>
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: 4px;
    background: var(--panel);
  }

  .status {
    min-height: 3em;
    padding: 0.8rem 1rem;
    border-bottom: 1px solid var(--line);
  }

  .status strong {
    display: block;
    font-size: 1.4rem;
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-top: 1px solid var(--line);
  }

  button {
    padding: 0.9rem;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  button:hover:enabled {
    background: var(--raised);
  }

  button:disabled {
    color: var(--dim);
    cursor: default;
    opacity: 0.6;
  }

  button.active:enabled {
    background: var(--accent);
    color: #fff;
  }
</style>
