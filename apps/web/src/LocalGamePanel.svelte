<script lang="ts">
  import type { Color, Outcome, PlayerNumber } from 'rules';
  import type { GameSnapshot } from './gameRecord.ts';
  import { COLOR_NAMES, turnText } from './gameText.ts';
  import LocalLeaveSeries from './LocalLeaveSeries.svelte';
  import Question from './Question.svelte';

  interface Props {
    snapshot: GameSnapshot;
    names: Record<Color, string>;
    claiming: boolean;
    isSeries: boolean;
    onclaim: () => void;
    onfinish: (outcome: Outcome) => void;
    onleave: (player: PlayerNumber) => void;
  }

  const { snapshot, names, claiming, isSeries, onclaim, onfinish, onleave }: Props = $props();

  let question = $state<'resign' | 'draw'>();

  const turn = $derived(snapshot.position.turn);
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
      <p>{turnText(turn)} ({names[turn]})</p>
    {/if}
  </div>
  {#if question === 'resign'}
    <Question
      question="{names[turn]} ({COLOR_NAMES[turn]}), do you really want to resign{isSeries ? ' this game' : ''}?"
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
  {#if isSeries}<LocalLeaveSeries {onleave} />{/if}
</section>
