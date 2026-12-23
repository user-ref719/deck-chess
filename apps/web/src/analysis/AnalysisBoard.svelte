<script lang="ts">
  import type { Color, NormalMove } from 'rules';
  import { onDestroy } from 'svelte';
  import CopyButton from '../CopyButton.svelte';
  import GameBoard from '../GameBoard.svelte';
  import type { GameSnapshot } from '../gameRecord.ts';
  import type { PlayerMemory } from '../online/playerMemory.ts';
  import { browsingCues, moveCues, type Sounds } from '../soundCues.ts';
  import StepButtons from '../StepButtons.svelte';
  import { boardQuery } from './boardAddress.ts';
  import { BoardEngine, type Thoughts } from './boardEngine.ts';
  import { openEngineWorker } from './browserEngine.ts';
  import { Engine } from './engine.ts';
  import EngineLines from './EngineLines.svelte';
  import type { FairPlay } from './liveGames.ts';
  import VariationList from './VariationList.svelte';
  import { sansOf, ucisOf, type Variations } from './variations.ts';

  interface Props {
    variations: Variations;
    /** The colour at the bottom. */
    side: Color;
    memory: PlayerMemory;
    sounds: Sounds;
    liveGames: FairPlay;
    /** To open another position. */
    onclose: () => void;
  }

  let { variations, side = $bindable(), memory, sounds, liveGames, onclose }: Props = $props();

  /** Browsers allow only so many changes of the address in a short time. */
  const ADDRESS_DELAY_MS = 300;

  let view = $derived(variations.view);
  let isEngineOn = $derived(memory.isEngineOn);
  let thoughts = $state.raw<Thoughts>({ state: 'off', evaluation: undefined });

  const node = $derived(view.line[view.shown] ?? view.start);
  const sans = $derived(sansOf(view.line));
  const snapshot = $derived<GameSnapshot>({
    position: node.position,
    legalMoves: node.position.legalMoves(),
    sans,
    moments: view.line,
    claim: { forPosition: false, moves: [] },
    end: undefined,
  });
  const query = $derived(
    boardQuery({ startFen: view.start.position.toFen(), moves: ucisOf(view.line), shown: view.shown, side }),
  );

  // svelte-ignore state_referenced_locally: it stays the same as long as the page is open.
  const thinking = new BoardEngine(new Engine(openEngineWorker, liveGames), next => (thoughts = next));
  $effect(() => thinking.look(isEngineOn ? node : undefined));
  onDestroy(() => thinking.close());

  $effect(() => {
    const address = query;
    const timer = setTimeout(() => history.replaceState(null, '', address), ADDRESS_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const change = (action: () => void): void => {
    const before = node;
    action();
    view = variations.view;
    if (node !== before) sounds.play(browsingCues(sans, view.shown));
  };

  const play = (move: NormalMove): void => {
    variations.play(move);
    view = variations.view;
    const end = node.position.end();
    sounds.play(moveCues({ sans: sans.slice(0, view.shown), end }));
  };

  const switchEngine = (isOn: boolean): void => {
    isEngineOn = isOn;
    memory.isEngineOn = isOn;
  };
</script>

<h1 class="title-line">Analysis board</h1>
<main class="board-screen">
  <GameBoard
    game={snapshot}
    shown={view.shown}
    isEarlier={false}
    orientation={side}
    isActive
    evaluation={thoughts.state === 'working' ? (thoughts.evaluation ?? 'unknown') : thoughts.evaluation}
    onplay={play}
    onclaim={() => {}}
  />
  <div class="side">
    <EngineLines position={node.position} {thoughts} onswitch={switchEngine} onplay={play} onretry={() => thinking.retry()} />
    <div class="moves">
      <StepButtons
        shown={view.shown}
        last={view.line.length - 1}
        onshow={moveCount => change(() => variations.goTo(moveCount))}
      />
      <VariationList {view} onshow={next => change(() => variations.show(next))} />
    </div>
    <div class="panel">
      <div class="buttons">
        <button onclick={() => (side = side === 'white' ? 'black' : 'white')}>Flip the board</button>
        <button onclick={onclose}>New position</button>
        <CopyButton label="Copy link" text={new URL(query, location.href).href} />
        <CopyButton label="Copy FEN" text={node.position.toFen()} />
      </div>
    </div>
  </div>
</main>

<style>
  .side {
    display: flex;
    flex-direction: column;
    gap: var(--button-gap);
    min-width: 0;
  }

  .moves {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    border-radius: var(--radius-panel);
    background: var(--panel);
  }

  /* The board and the buttons for browsing belong together. */
  @media (max-width: 800px) {
    .moves {
      flex: none;
      order: -1;
      border-radius: 0;
    }
  }
</style>
