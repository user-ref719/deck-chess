<script lang="ts">
  const { isMuted, ontoggle }: { isMuted: boolean; ontoggle: () => void } = $props();

  const label = $derived(isMuted ? 'Turn sounds on' : 'Turn sounds off');
</script>

<button aria-label={label} title={label} onclick={ontoggle}>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path class="speaker" d="M3 9.5v5h4l5 4.5V5L7 9.5z" />
    <path d={isMuted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4'} />
  </svg>
</button>

<style>
  /* Lies in the corner, on the score line if there is one, so that no screen has to make room for it. */
  button {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
  }

  button:hover {
    color: #fff;
  }

  svg {
    width: 1.35rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-width: 1.8;
  }

  .speaker {
    fill: currentColor;
    stroke-linejoin: round;
  }
</style>
