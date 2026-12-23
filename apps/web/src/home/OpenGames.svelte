<script lang="ts">
  import type { LiveGames } from '../analysis/liveGames.ts';
  import type { ComputerMemory } from '../computer/computerMemory.ts';
  import { matchText } from '../computer/savedMatch.ts';
  import type { PlayerMemory } from '../online/playerMemory.ts';
  import { roomAddress } from '../pageAddress.ts';

  /** The way back into whatever this browser has not finished yet. */
  interface Props {
    playerMemory: PlayerMemory;
    computerMemory: ComputerMemory;
    liveGames: LiveGames;
    oncontinue: () => void;
  }

  const { playerMemory, computerMemory, liveGames, oncontinue }: Props = $props();

  const read = () => ({
    runningRoom: liveGames.runningRoom,
    recentRoom: playerMemory.recentRoom(Date.now()),
    match: computerMemory.match,
  });

  let open = $state.raw(read());
</script>

<!-- Another tab may have started or finished something. -->
<svelte:window onstorage={() => (open = read())} />

{#if open.runningRoom ?? open.recentRoom}
  {const roomId = $derived(open.runningRoom ?? open.recentRoom ?? '')}
  <div class="open">
    <p>{open.runningRoom ? 'You are playing an online game in this browser.' : 'You were in a room a short while ago.'}</p>
    <a class="button" href={roomAddress(roomId)}>{open.runningRoom ? 'Back to the game' : 'Back to the room'}</a>
  </div>
{/if}
{#if open.match}
  <div class="open">
    <p>{matchText(open.match)}</p>
    <button onclick={oncontinue}>Go on</button>
  </div>
{/if}

<style>
  .open {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--button-gap);
    align-items: center;
    padding-bottom: var(--group-gap);
    border-bottom: 1px solid var(--line);
  }

  p {
    font-size: var(--size-option);
    line-height: 1.35;
  }
</style>
