<script lang="ts" module>
  import type { ComputerMemory } from '../computer/computerMemory.ts';
  import type { LiveGames } from '../analysis/liveGames.ts';
  import type { Network } from '../online/network.ts';
  import type { PlayerMemory } from '../online/playerMemory.ts';
  import type { ChoiceMemory, GameChoices, Opponent } from './newGame.ts';

  export interface NewGameProps {
    choiceMemory: ChoiceMemory;
    playerMemory: PlayerMemory;
    computerMemory: ComputerMemory;
    liveGames: LiveGames;
    /** Undefined if this copy of the site does not know the address of a game server. */
    network: Network | undefined;
    /** Chosen instead of the last one, for whoever comes from a match against the computer. */
    opponent?: Opponent | undefined;
    /** Why the last room could not be created. */
    error?: string | undefined;
    onstart: (choices: GameChoices) => void;
    /** Goes on with the match against the computer. */
    oncontinue: () => void;
  }
</script>

<script lang="ts">
  import { SERIES_LENGTHS } from 'rules';
  import { untrack } from 'svelte';
  import { type Level, LEVEL_NAMES, LEVELS } from '../computer/levels.ts';
  import { isUnfinished } from '../computer/savedMatch.ts';
  import { SETUP_MINUTES } from 'server/protocol';
  import { minutesText, timeControlText } from '../online/onlineText.ts';
  import OptionGroup from '../OptionGroup.svelte';
  import PlayerNameField from '../PlayerNameField.svelte';
  import Question from '../Question.svelte';
  import { KING_RULE } from '../seriesText.ts';
  import { TIME_CONTROLS } from './newGame.ts';
  import OpenGames from './OpenGames.svelte';

  const { choiceMemory, playerMemory, computerMemory, liveGames, network, opponent, error, onstart, oncontinue }: NewGameProps =
    $props();

  const LENGTHS = [
    { value: 0, label: 'Free', fullLabel: 'Free play' },
    ...SERIES_LENGTHS.map(length => ({ value: length, label: String(length), fullLabel: `${length} games` })),
  ];
  const TIMES = TIME_CONTROLS.map((choice, index) => ({ value: index, label: timeControlText(choice) }));
  const BUILD_TIMES = SETUP_MINUTES.map(minutes => ({ value: minutes, label: `${minutes} min`, fullLabel: minutesText(minutes) }));
  const LEVEL_CHOICES = LEVELS.map(level => ({
    value: level,
    label: String(level),
    fullLabel: `Level ${level}, ${LEVEL_NAMES[level]}`,
  }));
  const MAIN_BUTTONS: Record<Opponent, string> = { friend: 'Create a link', computer: 'Play', device: 'Start' };

  let choices = $state<GameChoices>(
    untrack(() => {
      const last = { ...choiceMemory.choices, ...(opponent && { opponent }) };
      return last.opponent === 'friend' && !network ? { ...last, opponent: 'computer' } : last;
    }),
  );
  let name = $state(untrack(() => playerMemory.name));
  let isReplacing = $state(false);

  const opponents = $derived([
    { value: 'friend', label: 'Friend', disabled: !network },
    { value: 'computer', label: 'Computer' },
    { value: 'device', label: 'Same device' },
  ] satisfies { value: Opponent; label: string; disabled?: boolean }[]);
  const isWithFriend = $derived(choices.opponent === 'friend');

  const choose = (change: Partial<GameChoices>): void => {
    choices = { ...choices, ...change };
    choiceMemory.choices = choices;
    isReplacing = false;
  };

  // Wakes the server while the player is still choosing.
  $effect(() => {
    if (isWithFriend) void network?.checkServer().catch(() => {});
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (isWithFriend) {
      if (!name.trim()) return;
      playerMemory.name = name.trim();
    } else if (choices.opponent === 'computer' && isUnfinished(computerMemory.match)) {
      isReplacing = true;
      return;
    }
    onstart(choices);
  };
</script>

<div class="panel">
  <p class="note">Both players arrange their back rank in secret. The rest is normal chess.</p>
  <OpenGames {playerMemory} {computerMemory} {liveGames} {oncontinue} />
  <form onsubmit={submit}>
    <div class="group">
      <OptionGroup
        label="Opponent"
        name="opponent"
        choices={opponents}
        columns={3}
        bind:value={() => choices.opponent, opponent => choose({ opponent })}
      />
      <p class="note">
        {#if !network}Online play is not set up on this site yet.{/if}
        {#if isWithFriend}
          Create a room and send your friend the link.
        {:else if choices.opponent === 'device'}
          Two players take turns on one screen.
        {/if}
      </p>
    </div>
    {#if isWithFriend}
      <PlayerNameField bind:name />
    {:else if choices.opponent === 'computer'}
      <OptionGroup
        label="Level"
        name="level"
        choices={LEVEL_CHOICES}
        columns={4}
        detail={LEVEL_NAMES[choices.level]}
        bind:value={() => choices.level, (level: Level) => choose({ level })}
      />
    {/if}
    <div class="group">
      <OptionGroup
        label="Games in the series"
        name="length"
        choices={LENGTHS}
        columns={4}
        bind:value={
          () => choices.seriesLength ?? 0,
          chosen => choose({ seriesLength: SERIES_LENGTHS.find(length => length === chosen) ?? null })
        }
      />
      <p class="note">
        {#if choices.seriesLength === null}
          As many rematches as you like, with any setups. Your last setup is ready for the next game.
        {:else}
          {KING_RULE}
        {/if}
      </p>
    </div>
    {#if isWithFriend}
      <OptionGroup
        label="Minutes + seconds per move"
        name="time-control"
        choices={TIMES}
        columns={3}
        bind:value={
          () => TIME_CONTROLS.findIndex(({ initialSeconds, incrementSeconds }) =>
            initialSeconds === choices.timeControl.initialSeconds && incrementSeconds === choices.timeControl.incrementSeconds),
          index => choose({ timeControl: TIME_CONTROLS[index] ?? choices.timeControl })
        }
      />
      <OptionGroup
        label="Time to build a setup"
        name="setup-time"
        choices={BUILD_TIMES}
        columns={3}
        bind:value={() => choices.setupMinutes, setupMinutes => choose({ setupMinutes })}
      />
    {/if}
    {#if error && isWithFriend}<p class="error" role="alert">{error}</p>{/if}
    {#if isReplacing}
      <Question
        question="Your match against the computer is not over. A new one takes its place."
        answers={[{ label: 'Start a new one', onchoose: () => onstart(choices) }]}
        cancelLabel="Go on with it"
        oncancel={oncontinue}
      />
    {:else}
      <button class="main" disabled={isWithFriend && !name.trim()}>{MAIN_BUTTONS[choices.opponent]}</button>
    {/if}
    {#if choices.opponent === 'computer'}
      <p class="note">There are no clocks. The match stays in this browser, so you can close the page and go on later.</p>
    {/if}
  </form>
</div>

<style>
  form {
    display: grid;
    gap: var(--group-gap);
    min-width: 0;
  }
</style>
