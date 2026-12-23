import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { loadEngine } from '../../../../packages/engine/test/support/loadedEngine.ts';
import { type Contestant, playMatch, pointsShare } from './support/levelMatch.ts';

/**
 * Too few games to measure anything; `pnpm --filter web measure-levels` does that, also for the two strongest levels.
 * Neighbouring levels are too close to each other for so few games.
 */
const MATCHES: readonly { pair: readonly [Contestant, Contestant]; gameCount: number }[] = [
  { pair: ['beginner', 1], gameCount: 10 },
  { pair: [2, 1], gameCount: 10 },
  { pair: [3, 1], gameCount: 10 },
  { pair: [4, 2], gameCount: 10 },
  { pair: [5, 3], gameCount: 8 },
  { pair: [6, 4], gameCount: 4 },
];

for (const { pair, gameCount } of MATCHES) {
  test(`${pair[0]} is clearly stronger than level ${pair[1]}`, async () => {
    const share = pointsShare(await playMatch(await loadEngine(), pair, gameCount, 77));
    equal(share >= 0.75, true, `only ${share}`);
  });
}
