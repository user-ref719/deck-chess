<script lang="ts">
  import type { NormalMove, Position } from 'rules';
  import { endText } from '../gameText.ts';
  import { LINE_COUNT, type Thoughts } from './boardEngine.ts';
  import { readableLine } from './lineText.ts';
  import { scoreText } from './score.ts';

  interface Props {
    position: Position;
    thoughts: Thoughts;
    onswitch: (isOn: boolean) => void;
    onplay: (move: NormalMove) => void;
    onretry: () => void;
  }

  const { position, thoughts, onswitch, onplay, onretry }: Props = $props();

  const isOn = $derived(thoughts.state !== 'off');
  const evaluation = $derived(thoughts.evaluation);
  const end = $derived(position.end());
  const lines = $derived(
    (evaluation?.lines ?? []).slice(0, LINE_COUNT).flatMap(({ score, moves }) => {
      const line = readableLine(position, moves);
      return line ? [{ score, ...line }] : [];
    }),
  );
</script>

<section class="panel" aria-label="Engine">
  <div class="head">
    <label><input type="checkbox" role="switch" checked={isOn} onchange={event => onswitch(event.currentTarget.checked)} /> Engine</label>
    {#if evaluation}
      <strong>{scoreText(evaluation.score)}</strong>
      {#if evaluation.depth > 0}<span>depth {evaluation.depth}{thoughts.state === 'working' ? '…' : ''}</span>{/if}
    {:else if thoughts.state === 'working' }
      <span>thinking…</span>
    {/if}
  </div>
  {#if thoughts.state === 'failed'}
    <p role="alert">The chess engine could not be loaded. You can still move the pieces.</p>
    <button onclick={onretry}>Try again</button>
  {:else if end}
    <p>{endText(end)}</p>
  {:else if isOn}
    <ol aria-label="Best continuations">
      {#each lines as { score, move, first, rest }, index (index)}
        <li>
          <b>{scoreText(score)}</b>
          <button title="Play this move" onclick={() => onplay(move)}>{first}</button>
          <span>{rest}</span>
        </li>
      {/each}
    </ol>
  {/if}
</section>

<style>
  section {
    flex: none;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 2.75rem;
    padding: 0 1rem;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    margin-right: auto;
    cursor: pointer;
  }

  input {
    flex: none;
    width: 1.2rem;
    height: 1.2rem;
    accent-color: var(--accent);
  }

  strong {
    color: #fff;
    font-size: 1.2rem;
  }

  .head span {
    color: var(--dim);
    font-size: 0.85rem;
  }

  p {
    margin: 0;
    padding: 0.5rem 1rem;
  }

  /* The place for all lines is always there, so that nothing below moves while the engine is thinking. */
  ol {
    height: calc(3 * 2.4rem + 1px);
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    height: 2.4rem;
    padding: 0 1rem;
    font-size: 0.9rem;
    white-space: nowrap;
  }

  b {
    flex: none;
    width: 3rem;
    color: #fff;
  }

  li button {
    flex: none;
    height: 100%;
    padding: 0 0.4rem;
    color: var(--accent);
  }

  li span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
