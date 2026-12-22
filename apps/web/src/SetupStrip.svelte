<script lang="ts">
  import { charToRole, type Color } from 'rules';

  interface Props {
    code: string;
    /** The colour of the pieces. */
    color: Color;
    /** The side from which the files are seen. */
    orientation?: Color;
  }

  const { code, color, orientation = 'white' }: Props = $props();

  const letters = $derived(orientation === 'white' ? [...code] : [...code].reverse());
</script>

<!-- The cg-wrap class gives the pieces the same images as on the board. -->
<span class="strip cg-wrap" role="img" aria-label={code}>
  {#each letters as letter, index (index)}
    <span class={{ king: letter === 'K' }}><piece class="{color} {charToRole(letter)}"></piece></span>
  {/each}
</span>

<style>
  .strip {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    border-radius: 3px;
    overflow: hidden;
    background: #6b6560;
  }

  .strip > span {
    position: relative;
    aspect-ratio: var(--cell-ratio, 1);
  }

  /* Not the piece inside, whose class is "king" as well. */
  .strip > .king {
    background: rgb(54 146 231 / 55%);
  }

  piece {
    width: 100%;
    height: 100%;
    background-position: center;
    background-size: contain;
    background-repeat: no-repeat;
  }
</style>
