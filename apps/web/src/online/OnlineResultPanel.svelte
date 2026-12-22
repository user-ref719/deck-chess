<script lang="ts">
  import type { GameResult, RoomState } from 'server/protocol';
  import ResultPanel from '../ResultPanel.svelte';
  import OnlineLeaveSeries from './OnlineLeaveSeries.svelte';
  import NextStep from './NextStep.svelte';
  import type { OnlineGameView } from './onlineGame.ts';
  import { isSeriesRunning, type OnlineView, opponentIn, type RoomRequest } from './onlineRoom.ts';
  import { outcomeOf } from './onlineText.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    game: OnlineGameView;
    result: GameResult;
    isLinked: boolean;
    now: number;
    onrequest: (request: RoomRequest) => void;
  }

  const { view, room, game, result, isLinked, now, onrequest }: Props = $props();

  const outcome = $derived(outcomeOf(result));
  const verdict = $derived(outcome.winner && (outcome.winner === game.you ? 'You won!' : 'You lost.'));
</script>

<ResultPanel {outcome} verdict={verdict ?? ''} pgn={result.pgn} games={view.games}>
  {#snippet next()}
    <NextStep {view} {room} {isLinked} {now} {onrequest} />
  {/snippet}
  {#snippet footer()}
    {#if isSeriesRunning(room)}
      <OnlineLeaveSeries
        opponentName={opponentIn(room)?.name ?? 'Your opponent'}
        {isLinked}
        onleave={() => onrequest('series:leave')}
      />
    {/if}
  {/snippet}
</ResultPanel>
