<script lang="ts">
  import { onDestroy } from 'svelte';
  import { analyseGames } from '../analysis/gameAnalyses.svelte.ts';
  import type { LiveGames } from '../analysis/liveGames.ts';
  import { showTopOfPage } from '../page.ts';
  import { HOME_ADDRESS } from '../pageAddress.ts';
  import type { GameChoices } from '../home/newGame.ts';
  import ScoreLine from '../ScoreLine.svelte';
  import SeriesSummary from '../SeriesSummary.svelte';
  import type { SetupLibrary } from '../setupLibrary.ts';
  import SiteHeader from '../SiteHeader.svelte';
  import type { Sounds } from '../soundCues.ts';
  import InvitePanel from './InvitePanel.svelte';
  import JoinForm from './JoinForm.svelte';
  import type { Network } from './network.ts';
  import OnlineGameScreen from './OnlineGameScreen.svelte';
  import { type Entry, namesIn, OnlineRoom, type OnlineView, opponentIn } from './onlineRoom.ts';
  import OnlineSetupScreen from './OnlineSetupScreen.svelte';
  import { LINK_TEXTS, problemText } from './onlineText.ts';
  import type { PlayerMemory } from './playerMemory.ts';
  import SeriesLeftScreen from './SeriesLeftScreen.svelte';
  import SetupCountdown from './SetupCountdown.svelte';

  interface Props {
    network: Network;
    library: SetupLibrary;
    memory: PlayerMemory;
    sounds: Sounds;
    liveGames: LiveGames;
    /** The room in the page's address, if there is one. */
    roomId: string | undefined;
    /** The time to build a setup that the invite link names. */
    invitedFor: SetupMinutes | undefined;
    /** What the room is to be like that is created if the address leads to none. */
    newRoom: Pick<GameChoices, 'seriesLength' | 'timeControl' | 'setupMinutes'>;
    /** The player has a seat in this room now, so the page's address should lead there. */
    onenter: (roomId: string) => void;
    /** No room could be created. */
    onfail: (reason: string) => void;
  }

  const { network, library, memory, sounds, liveGames, roomId, invitedFor = 1, newRoom, onenter, onfail }: Props = $props();

  let onlineRoom = $state.raw<OnlineRoom>();
  let view = $state.raw<OnlineView>();
  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  const analyses = analyseGames(liveGames, () => view?.games ?? []);

  const showView = (next: OnlineView): void => {
    const hasEntered = !view?.seat && next.seat;
    const hasNewPhase = view?.room?.phase !== next.room?.phase;
    view = next;
    if (next.problem && !next.seat && roomId === undefined) return onfail(problemText(next.problem));
    if (hasEntered) onenter(hasEntered.roomId);
    // The result of a game appears next to the board, where the players are already looking.
    if (hasNewPhase && !next.game?.result) showTopOfPage();
  };

  const enter = (entry: Entry): void => {
    onlineRoom?.leave();
    onlineRoom = new OnlineRoom(entry, {
      network,
      memory,
      sounds,
      liveGames,
      defaultSetup: () => library.defaultSetup()?.code,
      onchange: showView,
    });
    view = onlineRoom.view;
  };

  const returnToSeat = (): void => {
    const seat = roomId === undefined ? undefined : memory.seat(roomId);
    if (seat) enter({ how: 'return', seat });
  };

  /** The name has been asked for before a room is created. */
  const createRoom = (): void => {
    const { seriesLength, timeControl, setupMinutes } = newRoom;
    enter({ how: 'create', playerName: memory.name, seriesLength, timeControl, setupMinutes });
  };

  // svelte-ignore state_referenced_locally
  if (roomId === undefined) createRoom();
  else returnToSeat();
  onDestroy(() => onlineRoom?.leave());

  const checkConnection = (): void => {
    if (!document.hidden) onlineRoom?.checkConnection();
  };

  /** Tells a player who is looking at another tab what is going on. */
  const title = $derived.by(() => {
    const { room, game } = view ?? {};
    if (room?.phase === 'setup') return `${opponentIn(room)?.name} is here – build your setup`;
    if (room && room.nextGameInMs !== null) return 'The next game starts soon – Deck Chess';
    if (room?.phase === 'playing' && game?.snapshot.position.turn === game?.you) return 'Your move – Deck Chess';
    return 'Deck Chess';
  });
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window ononline={checkConnection} />
<svelte:document onvisibilitychange={checkConnection} />

{#if !onlineRoom || !view || (view.problem && !view.seat)}
  <JoinForm
    {network}
    {memory}
    roomId={roomId ?? ''}
    setupMinutes={invitedFor}
    error={view?.problem && problemText(view.problem)}
    onjoin={playerName => roomId && enter({ how: 'join', playerName, roomId })}
  />
{:else if view.problem && !view.game?.result}
  <SiteHeader />
  <main class="sheet panel">
    <p role="alert">{problemText(view.problem)}</p>
    {#if view.problem.code === 'replaced'}
      <button class="main" onclick={returnToSeat}>Play here</button>
    {:else}
      <a class="button" href={HOME_ADDRESS}>Back to the start page</a>
    {/if}
  </main>
{:else if !view.room}
  <SiteHeader />
  <main class="sheet panel">
    <p role="status">{LINK_TEXTS[view.link]}</p>
  </main>
{:else}
  {#if view.room.phase !== 'waiting'}
    <ScoreLine names={namesIn(view.room)} games={view.games} gameNumber={view.room.gameNumber} seriesLength={view.room.seriesLength}>
      {#if view.room.phase === 'setup'}<SetupCountdown room={view.room} readAt={view.roomReadAt} />{/if}
    </ScoreLine>
  {/if}
  {#if view.room.phase === 'waiting'}
    <InvitePanel {view} room={view.room} />
  {:else if view.room.phase === 'setup'}
    <!-- After a long absence this may be another game than before, with other files closed to the king. -->
    {#key view.room.gameNumber}
      <OnlineSetupScreen {view} room={view.room} {library} {onlineRoom} />
    {/key}
  {:else if view.game}
    <!-- The board is built for one side. After a long absence this may be another game than before. -->
    {#key view.game.you}
      <OnlineGameScreen {view} room={view.room} game={view.game} {onlineRoom} {library} {sounds} {analyses} />
    {/key}
  {:else if view.room.seriesEnd}
    <SeriesLeftScreen {view} room={view.room} {onlineRoom} />
  {/if}
  {#if view.room.seriesEnd && view.games.length > 0}
    <SeriesSummary {library} games={view.games} names={namesIn(view.room)} analyses={analyses.view} />
  {/if}
  {#if view.problem || view.link !== 'connected'}
    <div class="banner" role="status">
      {view.problem ? problemText(view.problem) : LINK_TEXTS[view.link]}
      {#if view.problem?.code === 'replaced'}<button onclick={returnToSeat}>Play here</button>{/if}
    </div>
  {/if}
{/if}

<style>
  /* Lies over the page, so that the board does not move while somebody is dragging a piece. */
  .banner {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 30;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;
    justify-content: center;
    min-height: 56px;
    padding: 6px var(--page-margin);
    background: var(--alert);
    text-align: center;
  }
</style>
