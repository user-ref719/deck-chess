<script lang="ts">
  import { type Outcome, playerOf } from 'rules';
  import type { Snippet } from 'svelte';
  import { COLOR_NAMES, turnText } from './gameText.ts';
  import { LOCAL_NAMES } from './localPlay.ts';
  import type { OfflineGame } from './offlinePlay.ts';
  import Question from './Question.svelte';

  interface Props {
    game: OfflineGame;
    claiming: boolean;
    isSeries: boolean;
    onclaim: () => void;
    onfinish: (outcome: Outcome) => void;
    footer: Snippet;
  }

  const { game, claiming, isSeries, onclaim, onfinish, footer }: Props = $props();

  let question = $state<'resign' | 'draw'>();

  const snapshot = $derived(game.snapshot);
  const turn = $derived(snapshot.position.turn);
  const name = $derived(LOCAL_NAMES[playerOf(turn, game.white)]);
  const canClaim = $derived(snapshot.claim.forPosition || snapshot.claim.moves.length > 0);

  const forget = (): void => {
    question = undefined;
  };
  // A question belongs to the player whose turn it was.
  $effect.pre(() => {
    void snapshot;
    forget();
  });
</script>

<section class="panel">
  <div class="status" role="status">
    {#if claiming}
      <p>Choose a highlighted piece and its move to claim the draw. Click anywhere else to cancel.</p>
    {:else}
      <p>{turnText(turn)} ({name})</p>
    {/if}
  </div>
  {#if question === 'resign'}
    <Question
      question="{name} ({COLOR_NAMES[turn]}), do you really want to resign{isSeries ? ' this game' : ''}?"
      answers={[
        {
          label: 'Yes, resign',
          onchoose: () => onfinish({ reason: 'resignation', winner: turn === 'white' ? 'black' : 'white' }),
        },
      ]}
      cancelLabel="Keep playing"
      oncancel={forget}
    />
  {:else if question === 'draw'}
    <Question
      question="Do both players agree to a draw?"
      answers={[{ label: 'Yes, draw', onchoose: () => onfinish({ reason: 'agreement', winner: undefined }) }]}
      cancelLabel="Keep playing"
      oncancel={forget}
    />
  {:else}
    <div class="buttons">
      {#if canClaim}
        <button data-claim-draw class={{ active: claiming }} onclick={onclaim}>Claim draw</button>
      {:else}
        <button onclick={() => (question = 'draw')}>Agree a draw</button>
      {/if}
      <button onclick={() => (question = 'resign')}>Resign</button>
    </div>
  {/if}
  {@render footer()}
</section>
