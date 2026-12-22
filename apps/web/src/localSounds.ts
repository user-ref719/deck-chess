import type { LocalView } from './localPlay.ts';
import { type Cue, NOTIFICATION, resultCues } from './soundCues.ts';

/** What two people on one device hear when `before` has turned into `after`, apart from the moves. */
export const localCues = (before: LocalView, after: LocalView): readonly Cue[] => {
  if (!before.game && after.game) return NOTIFICATION;
  const hasEnded = before.game && !before.game.outcome && after.game?.outcome;
  return hasEnded ? resultCues(after.games, after.seriesEnd) : [];
};
