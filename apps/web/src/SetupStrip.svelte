<script lang="ts">
  import type { Color } from 'rules';
  import SquareRow from './SquareRow.svelte';

  interface Props {
    code: string;
    /** The colour of the pieces. */
    color: Color;
    /** The side from which the files are seen. */
    orientation?: Color;
  }

  const { code, color, orientation = 'white' }: Props = $props();

  const letters = $derived([...(color === 'white' ? code : code.toLowerCase())]);
  const squares = $derived(orientation === 'white' ? letters : [...letters].reverse());
</script>

<span class="strip marks-king" role="img" aria-label={code}>
  <!-- On the left White sees a1, which is dark, and a8, which is light; Black sees h1 and h8. -->
  <SquareRow {squares} isFirstLight={color !== orientation} />
</span>

<style>
  .strip {
    display: block;
    overflow: hidden;
    border-radius: var(--radius-board);
  }
</style>
