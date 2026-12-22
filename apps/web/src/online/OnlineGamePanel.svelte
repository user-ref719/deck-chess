<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import CopyButton from '../CopyButton.svelte';
  import { COLOR_NAMES, endText, scoreText } from '../gameText.ts';
  import type { OnlineGameView } from './onlineGame.ts';
  import { type OnlineView, opponentIn } from './onlineRoom.ts';
  import { countdownText, outcomeOf, timeLeft } from './onlineText.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    game: OnlineGameView;
    /** Whether it is the player's turn to act. */
    isActive: boolean;
    /** What is left of the time to look at the revealed position. */
    lookMs: number;
    claiming: boolean;
    now: number;
    onclaim: () => void;
    onrequest: (request: 'draw:offer' | 'draw:accept' | 'resign' | 'win:claim' | 'rematch:offer') => void;
  }

  const { view, room, game, isActive, lookMs, claiming, now, onclaim, onrequest }: Props = $props();

  let isResigning = $state(false);

  const opponent = $derived(opponentIn(room));
  const opponentName = $derived(opponent?.name ?? 'Your opponent');
  const isLinked = $derived(view.link === 'connected' && !view.problem);
  const outcome = $derived(game.result && outcomeOf(game.result));
  const { claim, position } = $derived(game.snapshot);
  const canClaim = $derived(isActive && (claim.forPosition || claim.moves.length > 0));
  const hasOfferedDraw = $derived(game.drawOfferedBy === game.you);
  const isOfferedDraw = $derived(game.drawOfferedBy !== null && !hasOfferedDraw);
  const winClaimMs = $derived(
    opponent && opponent.winClaimInMs !== null ? timeLeft(opponent.winClaimInMs, view.roomReadAt, now) : undefined,
  );
  const hasOfferedRematch = $derived(room.rematchOfferedBy === room.you);
  const isOfferedRematch = $derived(room.rematchOfferedBy !== null && !hasOfferedRematch);

  const resign = (): void => {
    isResigning = false;
    onrequest('resign');
  };
</script>

<section class="panel">
  <div class="status" role="status">
    {#if outcome}
      <strong>{scoreText(outcome)}</strong>
      <p>
        {endText(outcome)}{#if outcome.winner}. {outcome.winner === game.you ? 'You won!' : 'You lost.'}{/if}
      </p>
      {#if isOfferedRematch}
        <p>{opponentName} wants a rematch.</p>
      {:else if hasOfferedRematch}
        <p>Waiting for {opponentName} to accept the rematch…</p>
      {/if}
    {:else if lookMs > 0}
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

  {#if game.result}
    <div class="column">
      <CopyButton text={game.result.pgn} label="Copy PGN" />
      <button disabled={!isLinked || hasOfferedRematch} onclick={() => onrequest('rematch:offer')}>
        {isOfferedRematch ? 'Accept the rematch' : hasOfferedRematch ? 'Rematch offered' : 'Rematch'}
      </button>
    </div>
  {:else if isResigning}
    <p class="question">Do you really want to resign?</p>
    <div class="buttons">
      <button class="danger" disabled={!isLinked} onclick={resign}>Yes, resign</button>
      <button onclick={() => (isResigning = false)}>Keep playing</button>
    </div>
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
</section>

<style>
  .status {
    min-height: 4.4rem;
    padding: 0.7rem 1rem;
  }

  .status strong {
    display: block;
    font-size: 1.2rem;
  }

  p {
    margin: 0.2rem 0;
  }

  .question,
  .away p {
    margin: 0;
    padding: 0.7rem 1rem;
  }

  .away,
  .column {
    display: grid;
    border-top: 1px solid var(--line);
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-top: 1px solid var(--line);
  }

  .danger {
    color: #e88;
  }
</style>
