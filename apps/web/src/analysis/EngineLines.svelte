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
      {#if evaluation.depth > 0}<span class="label">depth {evaluation.depth}{thoughts.state === 'working' ? '…' : ''}</span>{/if}
    {:else if thoughts.state === 'working' }
      <span class="label">thinking…</span>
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
    gap: 0;
    padding-block: 4px;
  }

  .head {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: var(--touch);
    margin-right: auto;
    cursor: pointer;
  }

  input {
    flex: none;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--selected);
  }

  strong {
    font-size: var(--size-main);
  }

  p {
    padding: 8px 0;
  }

  /* The place for all lines is always there, so that nothing below moves while the engine is thinking. */
  ol {
    height: calc(3 * var(--touch) + 1px);
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    height: var(--touch);
    font-size: var(--size-option);
    white-space: nowrap;
  }

  b {
    flex: none;
    width: 48px;
  }

  li button {
    flex: none;
    justify-content: start;
    padding: 0 8px;
    background: none;
    font-size: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  li button:hover {
    background: var(--raised);
  }

  li span {
    overflow: hidden;
    color: var(--text-2);
    text-overflow: ellipsis;
  }
</style>
