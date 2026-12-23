import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { positionAfter, type Step, stepForKey } from '../src/browsing.ts';

const NO_MODIFIERS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, target: null };

test('the four steps, also at both ends of the game and before the first move', () => {
  const expected: [shown: number, last: number, targets: Record<Step, number>][] = [
    [3, 7, { start: 0, back: 2, forward: 4, end: 7 }],
    [0, 7, { start: 0, back: 0, forward: 1, end: 7 }],
    [7, 7, { start: 0, back: 6, forward: 7, end: 7 }],
    [0, 0, { start: 0, back: 0, forward: 0, end: 0 }],
  ];
  for (const [shown, last, targets] of expected) {
    for (const [step, target] of Object.entries(targets)) {
      equal(positionAfter(step as Step, shown, last), target, `${step} from ${shown} of ${last}`);
    }
  }
});

test('the arrow keys as on Lichess, but no other keys and no shortcuts of the browser', () => {
  const steps = { ArrowLeft: 'back', ArrowRight: 'forward', ArrowUp: 'start', ArrowDown: 'end', Enter: undefined };
  for (const [key, step] of Object.entries(steps)) equal(stepForKey({ ...NO_MODIFIERS, key }), step, key);
  equal(stepForKey({ ...NO_MODIFIERS, key: 'ArrowLeft', altKey: true }), undefined);
  equal(stepForKey({ ...NO_MODIFIERS, key: 'ArrowRight', metaKey: true }), undefined);
});
