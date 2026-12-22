<script lang="ts">
  import HomeScreen from './HomeScreen.svelte';
  import LocalScreen from './LocalScreen.svelte';
  import { browserNetwork, readServerUrl } from './online/network.ts';
  import OnlineScreen from './online/OnlineScreen.svelte';
  import { PlayerMemory } from './online/playerMemory.ts';
  import { showTopOfPage } from './page.ts';
  import { browserStorage, SetupLibrary } from './setupLibrary.ts';

  // During development the server runs on the same computer as the site, also when a phone opens it.
  const DEVELOPMENT_SERVER = import.meta.env.DEV ? `http://${location.hostname}:3000` : undefined;
  const ROOM_PARAMETER = 'room';

  const library = new SetupLibrary(browserStorage());
  const memory = new PlayerMemory(browserStorage());
  const serverUrl = readServerUrl(import.meta.env.VITE_SERVER_URL) ?? readServerUrl(DEVELOPMENT_SERVER);
  const network = serverUrl && browserNetwork(serverUrl);

  let roomId = $state(new URLSearchParams(location.search).get(ROOM_PARAMETER) ?? undefined);
  let screen = $derived<'home' | 'online' | 'local'>(roomId ? 'online' : 'home');

  const open = (next: 'online' | 'local'): void => {
    screen = next;
    showTopOfPage();
  };

  /** After a reload the page finds the room in its own address. */
  const showRoomInAddress = (enteredRoomId: string): void => {
    roomId = enteredRoomId;
    const address = new URL(location.href);
    address.searchParams.set(ROOM_PARAMETER, enteredRoomId);
    history.replaceState(null, '', address);
  };
</script>

{#if screen === 'online' && network}
  <OnlineScreen {network} {library} {memory} {roomId} onenter={showRoomInAddress} />
{:else if screen === 'local'}
  <LocalScreen {library} />
{:else}
  <HomeScreen isOnlineAvailable={network !== undefined} ononline={() => open('online')} onlocal={() => open('local')} />
{/if}

<footer>
  {#if screen !== 'home'}<p><a href="./">Start page</a></p>{/if}
  Deck Chess is free software under the GPL (<a href="https://github.com/user-ref719/deck-chess">source code</a>).
  Board: <a href="https://github.com/lichess-org/chessground">Chessground</a> by Lichess, GPL-3.0-or-later.
  Pieces: cburnett by Colin M.L. Burnett, GPL-2.0-or-later.
</footer>

<style>
  footer {
    padding: 1.8rem 1.2rem 1.2rem;
    color: var(--dim);
    font-size: 0.8rem;
    text-align: center;
  }

  footer p {
    margin: 0 0 0.8rem;
    font-size: 1rem;
  }
</style>
