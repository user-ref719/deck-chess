<script lang="ts">
  import type { NormalMove } from 'rules';
  import GameBoard from './GameBoard.svelte';
  import GamePanel from './GamePanel.svelte';
  import type { GameRecord } from './gameRecord.ts';

  const { record, onnewgame }: { record: GameRecord; onnewgame: () => void } = $props();

  let game = $derived(record.snapshot());
  let claiming = $state(false);
  let board: GameBoard;

  const play = (move: NormalMove): void => {
    record.play(move);
    game = record.snapshot();
  };

  const claimDraw = (nextMove?: NormalMove): void => {
    record.claimDraw(nextMove);
    game = record.snapshot();
  };
</script>

<GameBoard bind:this={board} bind:claiming {game} isActive={!game.end} onplay={play} onclaim={claimDraw} />
<GamePanel {game} {claiming} onclaim={() => board.pressClaimButton()} {onnewgame} />
