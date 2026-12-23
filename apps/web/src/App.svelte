<script lang="ts">
  import { onMount } from 'svelte';
  import AnalysisScreen from './analysis/AnalysisScreen.svelte';
  import { ANALYSIS_PARAMETER } from './analysis/boardAddress.ts';
  import { LiveGames } from './analysis/liveGames.ts';
  import { browserAudio, onTouch } from './browserAudio.ts';
  import ClosedDuringOnlineGame from './ClosedDuringOnlineGame.svelte';
  import { ComputerMemory } from './computer/computerMemory.ts';
  import ComputerScreen from './computer/ComputerScreen.svelte';
  import DecksScreen from './DecksScreen.svelte';
  import HomeScreen from './HomeScreen.svelte';
  import LocalScreen from './LocalScreen.svelte';
  import { browserClock, browserNetwork, readServerUrl } from './online/network.ts';
  import OnlineScreen from './online/OnlineScreen.svelte';
  import { PlayerMemory } from './online/playerMemory.ts';
  import { showTopOfPage } from './page.ts';
  import { browserStorage, SetupLibrary } from './setupLibrary.ts';
  import { SoundPlayer } from './soundPlayer.ts';
  import SoundSwitch from './SoundSwitch.svelte';

  // During development the server runs on the same computer as the site, also when a phone opens it.
  const DEVELOPMENT_SERVER = import.meta.env.DEV ? `http://${location.hostname}:3000` : undefined;
  const ROOM_PARAMETER = 'room';
  /** With this in its address the page opens the match against the computer. */
  const COMPUTER_PARAMETER = 'computer';

  type OtherScreen = 'online' | 'computer' | 'local' | 'decks' | 'analysis';

  const library = new SetupLibrary(browserStorage());
  const memory = new PlayerMemory(browserStorage());
  const computerMemory = new ComputerMemory(browserStorage());
  const sounds = new SoundPlayer(browserAudio, memory.isMuted);
  const liveGames = new LiveGames(browserStorage(), browserClock);
  const serverUrl = readServerUrl(import.meta.env.VITE_SERVER_URL) ?? readServerUrl(DEVELOPMENT_SERVER);
  const network = serverUrl && browserNetwork(serverUrl);

  let isMuted = $state(memory.isMuted);
  const parameters = new URLSearchParams(location.search);
  let roomId = $state(parameters.get(ROOM_PARAMETER) ?? undefined);
  const linkedScreen = parameters.has(COMPUTER_PARAMETER) ? 'computer' : 'home';
  const firstScreen = parameters.has(ANALYSIS_PARAMETER) ? 'analysis' : linkedScreen;
  let screen = $derived<'home' | OtherScreen>(roomId ? 'online' : firstScreen);

  onMount(() => onTouch(() => sounds.wake()));

  const toggleSounds = (): void => {
    isMuted = !isMuted;
    memory.isMuted = isMuted;
    sounds.isMuted = isMuted;
  };

  const open = (next: OtherScreen): void => {
    screen = next;
    showTopOfPage();
  };

  /** After a reload the page finds in its own address what it has shown. */
  const setInAddress = (parameter: string, value: string): void => {
    const address = new URL(location.href);
    address.searchParams.set(parameter, value);
    history.replaceState(null, '', address);
  };

  const enterRoom = (enteredRoomId: string): void => {
    roomId = enteredRoomId;
    setInAddress(ROOM_PARAMETER, enteredRoomId);
  };

  const openComputer = (): void => {
    open('computer');
    setInAddress(COMPUTER_PARAMETER, '');
  };
</script>

<!-- Another tab may have started or finished a game; timers may have slept with the device. -->
<svelte:window onstorage={() => liveGames.refresh()} />
<svelte:document onvisibilitychange={() => liveGames.refresh()} />

<SoundSwitch {isMuted} ontoggle={toggleSounds} />

{#if screen === 'online' && network}
  <OnlineScreen {network} {library} {memory} {sounds} {liveGames} {roomId} onenter={enterRoom} />
{:else if screen === 'computer'}
  <ClosedDuringOnlineGame
    {liveGames}
    title="Play against the computer"
    text="Until it is over you cannot play against the computer. Afterwards your match goes on where it was."
  >
    <ComputerScreen {library} {sounds} {liveGames} memory={computerMemory} playerName={memory.name} />
  </ClosedDuringOnlineGame>
{:else if screen === 'local'}
  <LocalScreen {library} {sounds} fairPlay={liveGames} />
{:else if screen === 'decks'}
  <DecksScreen {library} />
{:else if screen === 'analysis'}
  <AnalysisScreen {memory} {sounds} {liveGames} />
{:else}
  <HomeScreen
    isOnlineAvailable={network !== undefined}
    ononline={() => open('online')}
    oncomputer={openComputer}
    onlocal={() => open('local')}
    ondecks={() => open('decks')}
    onanalysis={() => open('analysis')}
  />
{/if}

<footer>
  {#if screen !== 'home'}<p><a href="./">Start page</a></p>{/if}
  Deck Chess is free software under the GPL (<a href="https://github.com/user-ref719/deck-chess">source code</a>).
  Board: <a href="https://github.com/lichess-org/chessground">Chessground</a> by Lichess, GPL-3.0-or-later.
  Pieces: cburnett by Colin M.L. Burnett, GPL-2.0-or-later.
  Engine: <a href="https://github.com/fairy-stockfish/Fairy-Stockfish">Fairy-Stockfish</a>, GPL-3.0
  (<a href="https://github.com/user-ref719/deck-chess/tree/main/packages/engine">exact source, changes and build script</a>).
  Sounds: JJTaynos and Kenney, CC0; PyChess, GPL-3.0.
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
