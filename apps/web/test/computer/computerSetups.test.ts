import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { FILES, isValidSetupCode, kingFile, mirroredSetup, type PlayedGame, randomSetupCode, type SeriesLength } from 'rules';
import { aimOf, chooseComputerSetup, COMPUTER_SETUPS, expectedKingSide } from '../../src/computer/computerSetups.ts';
import { LEVELS } from '../../src/computer/levels.ts';
import { seeded } from './support/random.ts';

const DRAWS = 4000;
const SETUP_WITH_KING_ON = FILES.map(file => randomSetupCode(seeded(1), FILES.filter(other => other !== file)));

const setupWithKingOn = (file: number): string => SETUP_WITH_KING_ON[file] ?? '';

const game = (player: string, computer: string): PlayedGame => ({ setups: [player, computer], white: 0, winner: null });

/** What the computer plays in a whole series, one setup after the other. */
const seriesOf = (length: SeriesLength, level: (typeof LEVELS)[number], random: () => number): string[] => {
  const games: PlayedGame[] = [];
  while (games.length < length) {
    games.push(game('RNBQKBNR', chooseComputerSetup({ level, seriesLength: length, games }, random)));
  }
  return games.map(({ setups }) => setups[1]);
};

/** The share of the draws in which `isWanted` is true. */
const share = <T>(draws: readonly T[], isWanted: (draw: T) => boolean): number =>
  draws.filter(isWanted).length / draws.length;

const isNear = (value: number, expected: number, tolerance = 0.03): boolean => Math.abs(value - expected) <= tolerance;

const draw = (choose: () => string): string[] => Array.from({ length: DRAWS }, choose);

describe('the list', () => {
  test('has the 31 setups of the design and their mirror images', () => {
    equal(new Set(COMPUTER_SETUPS).size, 62);
    equal(COMPUTER_SETUPS.every(isValidSetupCode), true);
    const perFile = FILES.map(file => COMPUTER_SETUPS.filter(code => kingFile(code) === file).length);
    deepEqual(perFile, [8, 8, 8, 7, 7, 8, 8, 8]);
  });
});

describe('without a history', () => {
  test('levels 1 and 2 play any legal setup, also ones that are not in the list', () => {
    for (const level of [1, 2] as const) {
      const random = seeded(level);
      const setups = draw(() => chooseComputerSetup({ level, seriesLength: null, games: [] }, random));
      equal(setups.every(isValidSetupCode), true);
      equal(new Set(setups).size > 1500, true);
      for (const file of FILES) equal(isNear(share(setups, code => kingFile(code) === file), 1 / 8), true);
    }
  });

  test('levels 3 to 8 play the list, half of the time mirrored, with every king file equally often', () => {
    for (const level of [3, 4, 5, 6, 7, 8] as const) {
      const random = seeded(level);
      const setups = draw(() => chooseComputerSetup({ level, seriesLength: null, games: [] }, random));
      equal(new Set(setups).size, 62);
      equal(setups.every(code => COMPUTER_SETUPS.includes(code)), true);
      equal(isNear(share(setups, code => kingFile(code) >= 4), 1 / 2), true);
      for (const file of FILES) equal(isNear(share(setups, code => kingFile(code) === file), 1 / 8), true);
    }
  });
});

describe('in a series', () => {
  test('the king never starts twice on the same file', () => {
    for (const level of LEVELS) {
      for (const length of [4, 6, 8] as const) {
        const random = seeded(10 * level + length);
        for (let count = 0; count < 100; count += 1) {
          equal(new Set(seriesOf(length, level, random).map(kingFile)).size, length);
        }
      }
    }
  });

  test('the weak files are not saved for the end, and the order cannot be foreseen', () => {
    const random = seeded(7);
    const orders = Array.from({ length: 1000 }, () => seriesOf(8, 3, random).map(kingFile));
    const isWeak = (file: number | undefined): boolean => file !== undefined && file >= 2 && file <= 5;
    for (let index = 0; index < 8; index += 1) {
      equal(isNear(share(orders, order => isWeak(order[index])), 1 / 2, 0.06), true, `game ${index + 1}`);
    }
    equal(new Set(orders.map(order => order.join(''))).size > 950, true);
  });
});

describe('looking at the player’s earlier games', () => {
  const [A, B, G, H] = [0, 1, 6, 7];

  test('in a series the king is expected on the good files that are left', () => {
    const afterKingsOn = (files: readonly number[]): number =>
      expectedKingSide({ seriesLength: 8, games: files.map(file => game(setupWithKingOn(file), 'RNBQKBNR')) });
    equal(afterKingsOn([]), 0);
    equal(afterKingsOn([A]) > 0, true);
    equal(afterKingsOn([A, B]) > afterKingsOn([A]), true);
    equal(afterKingsOn([G, H]) < 0, true);
    equal(isNear(afterKingsOn([A, H]), 0, 1e-9), true);
    // One of the good files counts more than the two weak ones on the other side.
    equal(afterKingsOn([A, B, G, 4, 5]) > 0, true);
  });

  test('in free play the player is expected to like a side again', () => {
    const games = [G, G, H].map(file => game(setupWithKingOn(file), 'RNBQKBNR'));
    equal(expectedKingSide({ seriesLength: null, games }) > 0, true);
  });

  test('levels 5 to 8 aim at that side a little more often, levels 3 and 4 do not', () => {
    for (const [files, side] of [[[A, B], 1], [[G, H], -1]] as const) {
      const games = files.map(file => game(setupWithKingOn(file), setupWithKingOn(3)));
      const aimingShare = (level: 3 | 4 | 5 | 6 | 7 | 8, known: readonly PlayedGame[]): number => {
        const random = seeded(level);
        const setups = draw(() => chooseComputerSetup({ level, seriesLength: 8, games: known }, random));
        return share(setups, code => aimOf(code) * side > 0);
      };
      const indifferent = aimingShare(3, games);
      for (const level of [5, 6, 7, 8] as const) {
        const gain = aimingShare(level, games) - indifferent;
        equal(gain > 0.03 && gain < 0.2, true, `level ${level}: ${gain}`);
      }
    }
  });

  test('a mirror image aims at the other side', () => {
    for (const code of COMPUTER_SETUPS) equal(isNear(aimOf(mirroredSetup(code)), -aimOf(code), 1e-9), true);
    equal(aimOf('KBBNNRRQ') > 0.5, true);
  });
});
