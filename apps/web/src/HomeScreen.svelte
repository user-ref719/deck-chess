<script lang="ts">
  interface Props {
    /** Whether this copy of the site knows the address of a game server. */
    isOnlineAvailable: boolean;
    ononline: () => void;
    oncomputer: () => void;
    onlocal: () => void;
    ondecks: () => void;
    onanalysis: () => void;
  }

  const { isOnlineAvailable, ononline, oncomputer, onlocal, ondecks, onanalysis }: Props = $props();
</script>

<main class="card">
  <h1>Deck Chess</h1>
  <p>Chess in which you build your own back rank, hidden from your opponent.</p>
  <div class="choices panel">
    <button disabled={!isOnlineAvailable} onclick={ononline}>
      <strong>Play online with a friend</strong>
      {isOnlineAvailable ? 'Create a room and send your friend the link.' : 'Online play is not set up on this site yet.'}
    </button>
    <button onclick={oncomputer}>
      <strong>Play against the computer</strong>
      Five levels, from beginner to expert.
    </button>
    <button onclick={onlocal}>
      <strong>Play on this device</strong>
      Two players take turns on one screen.
    </button>
    <button onclick={ondecks}>
      <strong>My decks</strong>
      Build setups in advance and look after the saved ones.
    </button>
    <button onclick={onanalysis}>
      <strong>Analysis board</strong>
      Try out moves for both sides with the help of a chess engine.
    </button>
  </div>
</main>

<style>
  .choices {
    margin-top: 1.5rem;
  }

  button {
    padding: 1.3rem 1rem;
    color: var(--dim);
    text-align: left;
  }

  button + button {
    border-top: 1px solid var(--line);
  }

  strong {
    display: block;
    margin-bottom: 0.3rem;
    color: var(--text);
    font-size: 1.15rem;
  }
</style>
