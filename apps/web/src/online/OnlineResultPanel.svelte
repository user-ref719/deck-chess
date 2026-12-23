<script lang="ts">
  import type { GameResult, RoomState } from 'server/protocol';
  import type { Snippet } from 'svelte';
  import ResultPanel from '../ResultPanel.svelte';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import OnlineLeaveSeries from './OnlineLeaveSeries.svelte';
  import NextStep from './NextStep.svelte';
  import type { OnlineGameView } from './onlineGame.ts';
  import { isSeriesRunning, namesIn, type OnlineView, opponentIn, type RoomRequest } from './onlineRoom.ts';
  import { outcomeOf } from './onlineText.ts';

  interface Props {
    library: SetupLibrary;
    view: OnlineView;
    room: RoomState;
    game: OnlineGameView;
    result: GameResult;
    isLinked: boolean;
    now: number;
    analysis: Snippet;
    onrequest: (request: RoomRequest) => void;
  }

  const { library, view, room, game, result, isLinked, now, analysis, onrequest }: Props = $props();

  const outcome = $derived(outcomeOf(result));
  const verdict = $derived(outcome.winner && (outcome.winner === game.you ? 'You won!' : 'You lost.'));
</script>

<ResultPanel {outcome} verdict={verdict ?? ''} pgn={result.pgn} {library} games={view.games} names={namesIn(room)} {analysis}>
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
