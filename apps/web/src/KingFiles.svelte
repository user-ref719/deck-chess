<script lang="ts">
  import { type Color, FILES } from 'rules';
  import { closedFilesText } from './seriesText.ts';

  /** Which files the opponent's king has used in this series; stands under the opponent's earlier setups. */
  interface Props {
    opponentName: string;
    usedFiles: readonly number[];
    /** The side from which the files are seen. */
    orientation: Color;
  }

  const { opponentName, usedFiles, orientation }: Props = $props();

  const files = $derived(orientation === 'white' ? FILES : [...FILES].reverse());
</script>

<div>
  <!-- The sentence below says the same. -->
  <div class="letters on-files" aria-hidden="true">
    {#each files as file (file)}
      <span class={{ used: usedFiles.includes(file) }}>{'abcdefgh'.charAt(file)}</span>
    {/each}
  </div>
  <p class="note">{closedFilesText(opponentName, usedFiles)}</p>
</div>

<style>
  .letters {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    margin: 5px 0 4px;
    color: var(--label);
    font-size: var(--size-small);
    line-height: 1.2;
    text-align: center;
  }

  .used {
    color: var(--used-file);
    text-decoration: line-through;
  }
</style>
