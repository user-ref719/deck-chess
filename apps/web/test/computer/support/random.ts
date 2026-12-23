import { seededRandom } from '../../../../../packages/rules/test/support/random.ts';

/** Like Math.random, but a failing test fails again on the next run. */
export const seeded = (seed: number): (() => number) => {
  const generator = seededRandom(seed);
  return () => generator.below(2 ** 30) / 2 ** 30;
};
