<script lang="ts">
  import type { TimeControl } from 'server/protocol';
  import { onMount } from 'svelte';
  import type { Network } from './network.ts';
  import type { Entry } from './onlineRoom.ts';
  import { timeControlText } from './onlineText.ts';
  import type { PlayerMemory } from './playerMemory.ts';

  interface Props {
    network: Network;
    memory: PlayerMemory;
    /** The room to which the player was invited; without it a new one is created. */
    invitedTo: string | undefined;
    error: string | undefined;
    onsubmit: (entry: Entry) => void;
  }

  const { network, memory, invitedTo, error, onsubmit }: Props = $props();

  const MAX_NAME_LENGTH = 30;
  const TIME_CONTROLS: TimeControl[] = [
    { initialSeconds: 3 * 60, incrementSeconds: 2 },
    { initialSeconds: 5 * 60, incrementSeconds: 3 },
    { initialSeconds: 10 * 60, incrementSeconds: 0 },
    { initialSeconds: 10 * 60, incrementSeconds: 5 },
    { initialSeconds: 15 * 60, incrementSeconds: 10 },
    { initialSeconds: 30 * 60, incrementSeconds: 20 },
  ];

  let name = $derived(memory.name);
  let timeControl = $state(1);

  // Wakes the server while the player is still typing.
  onMount(() => void network.checkServer().catch(() => {}));

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    const playerName = name.trim();
    const chosen = TIME_CONTROLS[timeControl];
    if (!playerName || !chosen) return;
    memory.name = playerName;
    if (invitedTo) onsubmit({ how: 'join', playerName, roomId: invitedTo });
    else onsubmit({ how: 'create', playerName, timeControl: chosen });
  };
</script>

<main class="card panel">
  <form onsubmit={submit}>
    <h1>{invitedTo ? 'You are invited to a game' : 'Play online with a friend'}</h1>
    <label>
      Your name
      <input maxlength={MAX_NAME_LENGTH} autocomplete="nickname" required bind:value={name} />
    </label>
    {#if !invitedTo}
      <fieldset>
        <legend>Minutes for each player + seconds added per move</legend>
        <div class="times">
          {#each TIME_CONTROLS as choice, index (index)}
            <label class="time">
              <input type="radio" name="time-control" value={index} bind:group={timeControl} />
              {timeControlText(choice)}
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="active" disabled={!name.trim()}>{invitedTo ? 'Join the game' : 'Create the room'}</button>
    {#if invitedTo}
      <p class="hint">After you join, both players have one minute to build their setups.</p>
    {/if}
  </form>
</main>

<style>
  form {
    display: grid;
    gap: 1.1rem;
  }

  form > label {
    display: grid;
    gap: 0.4rem;
  }

  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0;
    margin-bottom: 0.5rem;
  }

  .times {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .time {
    position: relative;
    padding: 0.8rem 0;
    border: 1px solid var(--line);
    border-radius: 3px;
    text-align: center;
    cursor: pointer;
  }

  .time input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .time:has(:checked) {
    border-color: var(--accent);
    background: var(--accent);
    color: #fff;
  }

  .time:has(:focus-visible) {
    outline: 2px solid var(--text);
    outline-offset: 2px;
  }
</style>
