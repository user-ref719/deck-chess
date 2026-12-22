<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import SetupScreen from '../SetupScreen.svelte';
  import { type OnlineView, opponentIn } from './onlineRoom.ts';
  import { countdownText, timeLeft } from './onlineText.ts';
  import { ticks } from './ticks.svelte.ts';

  interface Props {
    view: OnlineView;
    room: RoomState;
    library: SetupLibrary;
    onready: (code: string) => void;
    ondefaultchange: () => void;
  }

  const { view, room, library, onready, ondefaultchange }: Props = $props();

  const time = ticks(200);
  let defaultSetup = $derived(library.defaultSetup());

  const opponent = $derived(opponentIn(room));
  const isReady = $derived(view.submittedSetup !== undefined || room.players[room.you]?.ready === true);
  const countdown = $derived(countdownText(timeLeft(room.setupEndsInMs ?? 0, view.roomReadAt, time.now)));

  const libraryChanged = (): void => {
    defaultSetup = library.defaultSetup();
    ondefaultchange();
  };
</script>

{#snippet opponentStatus()}
  <p role="status">
    {#if opponent?.ready}
      {opponent.name} is ready.
    {:else if opponent?.connected}
      {opponent.name} is still building.
    {:else}
      {opponent?.name} has lost the connection.
    {/if}
  </p>
{/snippet}

{#if isReady}
  <main class="card panel">
    <h1>Your setup is ready</h1>
    {#if view.submittedSetup}<p>You play <code>{view.submittedSetup}</code>.</p>{/if}
    {@render opponentStatus()}
    <p>Both setups are revealed when both players are ready, or in <strong>{countdown}</strong> at the latest.</p>
  </main>
{:else}
  <main class="board-screen">
    <SetupScreen
      {library}
      savedSetups={() => library.list()}
      color="white"
      {onready}
      onlibrarychange={libraryChanged}
    >
      <strong class="title"><span>Build your setup</span><span role="timer">{countdown}</span></strong>
      {@render opponentStatus()}
      <p>
        Colours are drawn at the reveal. If the time runs out, you play
        {#if defaultSetup}your default setup “{defaultSetup.name}”.{:else}the classical setup.{/if}
      </p>
    </SetupScreen>
  </main>
{/if}

<style>
  .title {
    display: flex;
    justify-content: space-between;
    font-variant-numeric: tabular-nums;
  }

  .board-screen p {
    margin: 0.3rem 0 0;
  }
</style>
