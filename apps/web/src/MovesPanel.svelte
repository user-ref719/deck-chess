<script lang="ts">
  import type { Judgement } from './analysis/reviewedGame.ts';
  import MoveList from './MoveList.svelte';
  import StepButtons from './StepButtons.svelte';

  interface Props {
    sans: readonly string[];
    /** The number of moves that lead to the position on the board. */
    shown: number;
    /** Whether the game is going on and has already left the position on the board. */
    isEarlier: boolean;
    /** What the analysis says about the move that led to each position. */
    judgements?: readonly (Judgement | undefined)[] | undefined;
    onshow: (moveCount: number) => void;
  }

  const { sans, shown, isEarlier, judgements, onshow }: Props = $props();
</script>

<div>
  <StepButtons {shown} last={sans.length} {isEarlier} {onshow} />
  <MoveList {sans} {shown} {judgements} {onshow} />
</div>

<style>
  div {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border-radius: var(--radius-panel);
    background: var(--panel);
  }

  @media (max-width: 800px) {
    div {
      border-radius: 0;
    }
  }
</style>
