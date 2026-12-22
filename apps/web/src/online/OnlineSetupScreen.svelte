<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import { COLOR_NAMES } from '../gameText.ts';
  import { setupContext } from '../setupContext.ts';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import SetupScreen from '../SetupScreen.svelte';
  import OnlineLeaveSeries from './OnlineLeaveSeries.svelte';
  import { isSeriesRunning, type OnlineRoom, type OnlineView, opponentIn } from './onlineRoom.ts';
  import { hasSubmittedSetup } from './onlineSounds.ts';
  import { countdownText, timeLeft, timeoutText } from './onlineText.ts';
  import { ticks } from './ticks.svelte.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    library: SetupLibrary;
    onlineRoom: OnlineRoom;
  }

  const { view, room, library, onlineRoom }: Props = $props();

  const time = ticks(200);
  let defaultSetup = $derived(library.defaultSetup());

  const opponent = $derived(opponentIn(room));
  const opponentName = $derived(opponent?.name ?? 'Your opponent');
  const context = $derived(setupContext(view.games, room.seriesLength, room.you));
  const isReady = $derived(hasSubmittedSetup(view));
  const countdown = $derived(countdownText(timeLeft(room.setupEndsInMs ?? 0, view.roomReadAt, time.now)));

  const libraryChanged = (): void => {
    defaultSetup = library.defaultSetup();
    onlineRoom.sendDefaultSetup();
  };
</script>

{#snippet opponentStatus()}
  <p role="status">
    {#if opponent?.ready}
      {opponentName} is ready.
    {:else if opponent?.connected}
      {opponentName} is still building.
    {:else}
      {opponentName} has lost the connection.
    {/if}
  </p>
{/snippet}

{#snippet leaving()}
  {#if isSeriesRunning(room)}
    <OnlineLeaveSeries
      {opponentName}
      isLinked={view.link === 'connected' && !view.problem}
      onleave={() => onlineRoom.request('series:leave')}
    />
  {/if}
{/snippet}

{#if isReady}
  <main class="card panel">
    <h1>Your setup is ready</h1>
    {#if view.submittedSetup}<p>You play <code>{view.submittedSetup}</code>.</p>{/if}
    {@render opponentStatus()}
    <p>Both setups are revealed when both players are ready, or in <strong>{countdown}</strong> at the latest.</p>
    {@render leaving()}
  </main>
{:else}
  <main class="board-screen setup">
    <SetupScreen
      {library}
      savedSetups={() => library.list()}
      {context}
      {opponentName}
      onready={code => onlineRoom.submitSetup(code)}
      onlibrarychange={libraryChanged}
      footer={leaving}
    >
      <strong class="title"><span>Build your setup</span><span role="timer">{countdown}</span></strong>
      {@render opponentStatus()}
      <p>
        {context.color ? `You play ${COLOR_NAMES[context.color]}.` : 'Colours are drawn at the reveal.'}
        If the time runs out, you play {timeoutText(view.games, room.seriesLength, room.you, defaultSetup)}.
      </p>
    </SetupScreen>
  </main>
{/if}

<style>
  /* Stronger than the general rule for headings in a status. */
  .title.title.title {
    display: flex;
    justify-content: space-between;
    font-variant-numeric: tabular-nums;
  }
</style>
