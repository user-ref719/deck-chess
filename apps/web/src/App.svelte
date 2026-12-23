<script lang="ts">
  import { onMount } from 'svelte';
  import AnalysisScreen from './analysis/AnalysisScreen.svelte';
  import { LiveGames } from './analysis/liveGames.ts';
  import { browserAudio, onTouch } from './browserAudio.ts';
  import ClosedDuringOnlineGame from './ClosedDuringOnlineGame.svelte';
  import { ComputerMemory } from './computer/computerMemory.ts';
  import ComputerScreen from './computer/ComputerScreen.svelte';
  import { freshMatch } from './computer/savedMatch.ts';
  import CreditsScreen from './CreditsScreen.svelte';
  import DecksScreen from './DecksScreen.svelte';
  import HelpScreen from './HelpScreen.svelte';
  import HomeScreen from './home/HomeScreen.svelte';
  import { ChoiceMemory, type GameChoices, type Opponent } from './home/newGame.ts';
  import LocalScreen from './LocalScreen.svelte';
  import { browserClock, browserNetwork, readServerUrl } from './online/network.ts';
  import OnlineScreen from './online/OnlineScreen.svelte';
  import { PlayerMemory } from './online/playerMemory.ts';
  import { showTopOfPage } from './page.ts';
  import { HOME_ADDRESS, type LinkedPage, pageAddress, readAddress, roomAddress } from './pageAddress.ts';
  import { browserStorage, SetupLibrary } from './setupLibrary.ts';
  import SiteFooter from './SiteFooter.svelte';
  import { SoundPlayer } from './soundPlayer.ts';
  import SoundSwitch from './SoundSwitch.svelte';

  // During development the server runs on the same computer as the site, also when a phone opens it.
  const DEVELOPMENT_SERVER = import.meta.env.DEV ? `http://${location.hostname}:3000` : undefined;

  type Screen = 'home' | 'online' | 'local' | LinkedPage;

  const library = new SetupLibrary(browserStorage());
  const memory = new PlayerMemory(browserStorage());
  const computerMemory = new ComputerMemory(browserStorage());
  const choiceMemory = new ChoiceMemory(browserStorage());
  const sounds = new SoundPlayer(browserAudio, memory.isMuted);
  const liveGames = new LiveGames(browserStorage(), browserClock);
  const serverUrl = readServerUrl(import.meta.env.VITE_SERVER_URL) ?? readServerUrl(DEVELOPMENT_SERVER);
  const network = serverUrl && browserNetwork(serverUrl);

  const address = readAddress(location.search);
  let isMuted = $state(memory.isMuted);
  let roomId = $state(address.roomId);
  let screen = $state<Screen>(address.page ?? (address.roomId ? 'online' : 'home'));
  /** What was chosen on the home screen for the game that is played now. */
  let choices = $state.raw(choiceMemory.choices);
  let opponent = $state<Opponent>();
  let roomError = $state<string>();

  onMount(() => onTouch(() => sounds.wake()));

  const toggleSounds = (): void => {
    isMuted = !isMuted;
    memory.isMuted = isMuted;
    sounds.isMuted = isMuted;
  };

  /** After a reload the page finds in its own address what it has shown. */
  const open = (next: Screen, address: string): void => {
    screen = next;
    history.replaceState(null, '', address);
    showTopOfPage();
  };

  const enterRoom = (enteredRoomId: string): void => {
    roomId = enteredRoomId;
    history.replaceState(null, '', roomAddress(enteredRoomId));
  };

  const failToCreate = (error: string): void => {
    roomError = error;
    open('home', HOME_ADDRESS);
  };

  const openComputer = (): void => open('computer', pageAddress('computer'));

  /** There is no match against the computer any more, so the player can choose a new one. */
  const closeComputer = (): void => {
    opponent = 'computer';
    open('home', HOME_ADDRESS);
  };

  const start = (chosen: GameChoices): void => {
    choices = chosen;
    roomError = undefined;
    if (chosen.opponent === 'friend') return open('online', HOME_ADDRESS);
    if (chosen.opponent === 'device') return open('local', HOME_ADDRESS);
    const { level, seriesLength } = chosen;
    computerMemory.match = freshMatch({ level, seriesLength, playerName: memory.name || 'Player' });
    openComputer();
  };
</script>

<!-- Another tab may have started or finished a game; timers may have slept with the device. -->
<svelte:window onstorage={() => liveGames.refresh()} />
<svelte:document onvisibilitychange={() => liveGames.refresh()} />

<SoundSwitch {isMuted} ontoggle={toggleSounds} />

{#if screen === 'online' && network}
  <OnlineScreen
    {network}
    {library}
    {memory}
    {sounds}
    {liveGames}
    {roomId}
    invitedFor={address.setupMinutes}
    newRoom={choices}
    onenter={enterRoom}
    onfail={failToCreate}
  />
{:else if screen === 'computer'}
  <ClosedDuringOnlineGame
    {liveGames}
    title="Play against the computer"
    text="Until it is over you cannot play against the computer. Afterwards your match goes on where it was."
  >
    <ComputerScreen {library} {sounds} {liveGames} memory={computerMemory} onclose={closeComputer} />
  </ClosedDuringOnlineGame>
{:else if screen === 'local'}
  <LocalScreen {library} {sounds} fairPlay={liveGames} seriesLength={choices.seriesLength} />
{:else if screen === 'decks'}
  <DecksScreen {library} />
{:else if screen === 'analysis'}
  <AnalysisScreen {memory} {sounds} {liveGames} />
{:else if screen === 'help'}
  <HelpScreen invitation={address.roomId && roomAddress(address.roomId, address.setupMinutes)} />
{:else if screen === 'credits'}
  <CreditsScreen />
{:else}
  <HomeScreen
    {choiceMemory}
    playerMemory={memory}
    {computerMemory}
    {liveGames}
    {network}
    {opponent}
    error={roomError}
    onstart={start}
    oncontinue={openComputer}
  />
{/if}

<SiteFooter isHome={screen === 'home'} />
