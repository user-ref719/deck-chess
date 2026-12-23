<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import PlayerNameField from '../PlayerNameField.svelte';
  import SiteHeader from '../SiteHeader.svelte';
  import type { SetupMinutes } from 'server/protocol';
  import type { Network } from './network.ts';
  import { minutesText } from './onlineText.ts';
  import type { PlayerMemory } from './playerMemory.ts';

  interface Props {
    network: Network;
    memory: PlayerMemory;
    setupMinutes: SetupMinutes;
    error: string | undefined;
    onjoin: (playerName: string) => void;
  }

  const { network, memory, setupMinutes, error, onjoin }: Props = $props();

  let name = $state(untrack(() => memory.name));

  // Wakes the server while the player is still typing.
  onMount(() => void network.checkServer().catch(() => {}));

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (!name.trim()) return;
    memory.name = name.trim();
    onjoin(name.trim());
  };
</script>

<SiteHeader />
<main class="sheet panel">
  <h1>You are invited to a game</h1>
  <form onsubmit={submit}>
    <PlayerNameField bind:name />
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="main" disabled={!name.trim()}>Join the game</button>
    <p class="note">After you join, both players have {minutesText(setupMinutes)} to build their setups.</p>
  </form>
</main>

<style>
  form {
    display: grid;
    gap: var(--group-gap);
  }
</style>
