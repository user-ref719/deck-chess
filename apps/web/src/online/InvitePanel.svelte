<script lang="ts">
  import type { RoomState } from 'server/protocol';
  import CopyButton from '../CopyButton.svelte';
  import { formatText } from '../seriesText.ts';
  import SiteHeader from '../SiteHeader.svelte';
  import type { OnlineView } from './onlineRoom.ts';
  import { minutesText, timeControlText } from './onlineText.ts';

  const { view, room }: { view: OnlineView; room: RoomState } = $props();
</script>

<SiteHeader />
<main class="sheet panel">
  <h1>Invite your friend</h1>
  {#if view.seat?.inviteLink}
    <p>Send this link to your friend:</p>
    <p class="link">{view.seat.inviteLink}</p>
    <CopyButton text={view.seat.inviteLink} label="Copy link" isMain />
  {/if}
  <p role="status">Waiting for your friend…</p>
  <p class="note">
    {formatText(room.seriesLength)}, time control {timeControlText(room.timeControl)}. Keep this page open: as soon as your friend joins, you both have
    {minutesText(room.setupMinutes)} to build your setups.
  </p>
</main>

<style>
  .link {
    padding: 10px 12px;
    border: 1px solid var(--field-line);
    border-radius: var(--radius-control);
    background: var(--page);
    overflow-wrap: anywhere;
    user-select: all;
  }
</style>
