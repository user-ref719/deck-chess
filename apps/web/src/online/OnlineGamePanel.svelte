<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import { COLOR_NAMES } from '../gameText.ts';
  import Question from '../Question.svelte';
  import OnlineLeaveSeries from './OnlineLeaveSeries.svelte';
  import type { OnlineGameView } from './onlineGame.ts';
  import { isSeriesRunning, type OnlineView, opponentIn, type RoomRequest } from './onlineRoom.ts';
  import { countdownText, timeLeft } from './onlineText.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    game: OnlineGameView;
    /** Whether it is the player's turn to act. */
    isActive: boolean;
    /** Whether the server can be reached now. */
    isLinked: boolean;
    /** What is left of the time to look at the revealed position. */
    lookMs: number;
    claiming: boolean;
    now: number;
    onclaim: () => void;
    onrequest: (request: RoomRequest) => void;
  }

  const { view, room, game, isActive, isLinked, lookMs, claiming, now, onclaim, onrequest }: Props = $props();

  let isResigning = $state(false);

  const opponent = $derived(opponentIn(room));
  const opponentName = $derived(opponent?.name ?? 'Your opponent');
  const isSeries = $derived(isSeriesRunning(room));
  const { claim, position } = $derived(game.snapshot);
  const canClaim = $derived(isActive && (claim.forPosition || claim.moves.length > 0));
  const hasOfferedDraw = $derived(game.drawOfferedBy === game.you);
  const isOfferedDraw = $derived(game.drawOfferedBy !== null && !hasOfferedDraw);
  const winClaimMs = $derived(
    opponent && opponent.winClaimInMs !== null ? timeLeft(opponent.winClaimInMs, view.roomReadAt, now) : undefined,
  );

  const resign = (): void => {
    isResigning = false;
    onrequest('resign');
  };
</script>

<section class="panel">
  <div class="status" role="status">
    {#if lookMs > 0}
      <strong>You play {COLOR_NAMES[game.you]}</strong>
      <p>Look at the position. White’s clock starts in {countdownText(lookMs)}.</p>
    {:else if claiming}
      <p>Choose a highlighted piece and its move to claim the draw. Click anywhere else to cancel.</p>
    {:else}
      <p>{position.turn === game.you ? 'Your move' : `${opponentName} is thinking`}</p>
      {#if isOfferedDraw}
        <p>{opponentName} offers a draw. To decline, just play on.</p>
      {:else if hasOfferedDraw}
        <p>You have offered a draw.</p>
      {/if}
    {/if}
  </div>

  {#if winClaimMs !== undefined && isLinked}
    <div class="away">
      <p>
        {opponentName} has lost the connection.
        {#if winClaimMs > 0}You can claim the win in <strong>{countdownText(winClaimMs)}</strong>.{/if}
      </p>
      <button class="active" disabled={winClaimMs > 0} onclick={() => onrequest('win:claim')}>Claim the win</button>
    </div>
  {/if}

  {#if isResigning}
    <Question
      question="Do you really want to resign{isSeries ? ' this game' : ''}?"
      answers={[{ label: 'Yes, resign', onchoose: resign }]}
      cancelLabel="Keep playing"
      oncancel={() => (isResigning = false)}
      disabled={!isLinked}
    />
  {:else}
    <div class="buttons">
      {#if isOfferedDraw}
        <button class="active" disabled={!isLinked} onclick={() => onrequest('draw:accept')}>Accept draw</button>
      {:else if canClaim}
        <button data-claim-draw class={{ active: claiming }} onclick={onclaim}>Claim draw</button>
      {:else}
        <button disabled={!isLinked || hasOfferedDraw} onclick={() => onrequest('draw:offer')}>
          {hasOfferedDraw ? 'Draw offered' : 'Offer draw'}
        </button>
      {/if}
      <button disabled={!isLinked} onclick={() => (isResigning = true)}>Resign</button>
    </div>
  {/if}
  {#if isSeries}
    <OnlineLeaveSeries {opponentName} {isLinked} onleave={() => onrequest('series:leave')} />
  {/if}
</section>

<style>
  .status {
    min-height: 4.4rem;
  }

  .away p {
    margin: 0;
    padding: 0.7rem 1rem;
  }

  .away {
    display: grid;
    border-top: 1px solid var(--line);
  }

</style>
