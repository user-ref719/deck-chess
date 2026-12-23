/**
 * Looking again at the earlier positions of a game (Section 4.2 of DESIGN.md). A position is named by
 * the number of moves that lead to it, so 0 is the starting position.
 */

export type Step = 'start' | 'back' | 'forward' | 'end';

const KEYS = new Map<string, Step>([
  ['ArrowUp', 'start'],
  ['ArrowLeft', 'back'],
  ['ArrowRight', 'forward'],
  ['ArrowDown', 'end'],
]);

const TEXT_FIELDS = 'input, textarea, select, [contenteditable]';

/** Where `step` leads from the position `shown` in a game of `last` moves. */
export const positionAfter = (step: Step, shown: number, last: number): number => {
  const targets: Record<Step, number> = {
    start: 0,
    back: Math.max(0, shown - 1),
    forward: Math.min(last, shown + 1),
    end: last,
  };
  return targets[step];
};

type KeyPress = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'> & {
  target: unknown;
};

const isTyping = (target: unknown): boolean =>
  typeof Element !== 'undefined' && target instanceof Element && target.closest(TEXT_FIELDS) !== null;

/** Undefined if the key belongs to something else, such as a text field or a shortcut of the browser. */
export const stepForKey = ({ key, altKey, ctrlKey, metaKey, shiftKey, target }: KeyPress): Step | undefined => {
  if (altKey || ctrlKey || metaKey || shiftKey || isTyping(target)) return undefined;
  return KEYS.get(key);
};
