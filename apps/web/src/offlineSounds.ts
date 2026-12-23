import type { PlayerNumber } from 'rules';
import type { OfflineView } from './offlinePlay.ts';
import { browsingCues, type Cue, moveCues, NOTIFICATION, resultCues } from './soundCues.ts';

/** A move that has just been played, or the one to which the game has gone back. */
const boardCues = (before: OfflineView, after: OfflineView): readonly Cue[] => {
  const [known, now] = [before.game?.snapshot, after.game?.snapshot];
  if (!known || !now || now.sans.length === known.sans.length) return [];
  return now.sans.length > known.sans.length ? moveCues(now) : browsingCues(now.sans, now.sans.length);
};

/** What is heard when `before` has turned into `after`. Without a listener two people share the device. */
export const offlineCues = (before: OfflineView, after: OfflineView, listener?: PlayerNumber): readonly Cue[] => {
  if (!before.game && after.game) return NOTIFICATION;
  const hasEnded = before.game && !before.game.outcome && after.game?.outcome;
  return [...boardCues(before, after), ...(hasEnded ? resultCues(after.games, after.seriesEnd, listener) : [])];
};
