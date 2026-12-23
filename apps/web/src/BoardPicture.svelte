<script lang="ts">
  import SquareRow from './SquareRow.svelte';

  const EMPTY = Array<undefined>(8).fill(undefined);
  const ROWS = [
    Array<string>(8).fill('card'),
    Array<string>(8).fill('p'),
    ...Array<typeof EMPTY>(4).fill(EMPTY),
    Array<string>(8).fill('P'),
    [...'RKBNQBRN'],
  ];
</script>

<div role="img" aria-label="A board on which White’s setup can be seen and Black’s is still face down">
  {#each ROWS as squares, index (index)}
    <SquareRow {squares} isFirstLight={index % 2 === 0} />
  {/each}
</div>

<style>
  div {
    overflow: hidden;
    border-radius: var(--radius-board);
  }

  /* Only the two back ranks remain; the last one starts with a dark square like the real one. */
  @media (max-width: 1023px) {
    div > :global(:not(:first-child, :last-child)) {
      display: none;
    }
  }
</style>
