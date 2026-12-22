import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  barredKingFiles,
  colorOf,
  FILES,
  isValidSetupCode,
  kingFile,
  nextWhite,
  type PlayedGame,
  playerOf,
  type PlayerNumber,
  randomSetupCode,
  scoreOf,
  type SeriesLength,
  seriesEnd,
  setupAtTimeout,
  usedKingFiles,
} from '../src/index.ts';
import { seededRandom } from './support/random.ts';

const OTHERS = 'QRRBBNN';

const withKingOn = (file: number): string => `${OTHERS.slice(0, file)}K${OTHERS.slice(file)}`;

/** One letter per game: `0` and `1` for the winner, `=` for a draw. The kings move from file to file. */
const games = (winners: string): PlayedGame[] =>
  Array.from(winners, (winner, index) => ({
    setups: [withKingOn(index % 8), withKingOn(7 - (index % 8))],
    white: index % 2 === 0 ? 0 : 1,
    winner: winner === '=' ? null : (Number(winner) as PlayerNumber),
  }));

const endOf = (winners: string, length: SeriesLength | null) => seriesEnd(games(winners), length);

describe('colours', () => {
  test('are open before the first game and then alternate', () => {
    equal(nextWhite([]), undefined);
    deepEqual(['1', '10', '10='].map(winners => nextWhite(games(winners))), [1, 0, 1]);
  });

  test('belong to a player only for one game', () => {
    deepEqual([colorOf(0, 0), colorOf(1, 0), colorOf(0, 1), colorOf(1, 1)], ['white', 'black', 'black', 'white']);
    deepEqual([playerOf('white', 1), playerOf('black', 1)], [1, 0]);
  });
});

test('a win counts 1 and a draw ½', () => {
  deepEqual(scoreOf([]), [0, 0]);
  deepEqual(scoreOf(games('0==1=0')), [3.5, 2.5]);
});

describe('the end of a series', () => {
  test('comes when the opponent can no longer catch up, not earlier', () => {
    equal(endOf('00', 4), undefined);
    deepEqual(endOf('000', 4), { winner: 0, reason: 'score' });
    deepEqual(endOf('11=', 4), { winner: 1, reason: 'score' });
    equal(endOf('0000', 8), undefined);
    deepEqual(endOf('0000=', 8), { winner: 0, reason: 'score' });
    equal(endOf('111', 6), undefined);
    deepEqual(endOf('1111', 6), { winner: 1, reason: 'score' });
  });

  test('comes after the last game, possibly with a draw', () => {
    equal(endOf('0=1', 4), undefined);
    deepEqual(endOf('0=1=', 4), { winner: null, reason: 'score' });
    deepEqual(endOf('0=10', 4), { winner: 0, reason: 'score' });
    deepEqual(endOf('01=01===', 8), { winner: null, reason: 'score' });
  });

  test('comes at once when a player leaves, whatever the score is', () => {
    deepEqual(seriesEnd(games('00'), 6, 0), { winner: 1, reason: 'left' });
    deepEqual(seriesEnd([], 4, 1), { winner: 0, reason: 'left' });
  });

  test('does not exist in free play', () => {
    equal(endOf('0000000000', null), undefined);
  });
});

describe('the king rule', () => {
  test("bars the files of the player's own king only", () => {
    deepEqual(barredKingFiles(games('01='), 4, 0), [0, 1, 2]);
    deepEqual(barredKingFiles(games('01='), 4, 1), [5, 6, 7]);
  });

  test('does not exist in free play', () => {
    deepEqual(barredKingFiles(games('01='), null, 0), []);
    deepEqual(usedKingFiles(games('01='), 0), [0, 1, 2]);
  });

  test('leaves exactly one file for the last game of a series of 8', () => {
    const barred = barredKingFiles(games('01=01=='), 8, 0);
    deepEqual(FILES.filter(file => !barred.includes(file)), [7]);
  });

  test('is obeyed by random setups, which still reach every allowed one', () => {
    const { below } = seededRandom(2);
    const random = (): number => below(2 ** 32) / 2 ** 32;
    const barred = [0, 1, 2, 4, 5, 6, 7];
    const codes = Array.from({ length: 20_000 }, () => randomSetupCode(random, barred));
    equal(codes.every(code => isValidSetupCode(code) && kingFile(code) === 3), true);
    equal(new Set(codes).size, 5040 / 8);
    throws(() => randomSetupCode(random, FILES), /No file is left/);
  });
});

describe('the setup of a player who runs out of time', () => {
  const [CLASSICAL, DEFAULT] = ['RNBQKBNR', 'BBNNRRQK'];
  const after = (...codes: string[]): PlayedGame[] =>
    codes.map(code => ({ setups: [code, CLASSICAL], white: 0, winner: null }));

  test('in the first game: the default setup, or else the classical one', () => {
    for (const length of [4, null] as const) {
      deepEqual(setupAtTimeout([], length, 0, DEFAULT), { kind: 'default', code: DEFAULT });
      deepEqual(setupAtTimeout([], length, 0, undefined), { kind: 'classical', code: CLASSICAL });
    }
  });

  test('in a rematch of free play: the previous setup', () => {
    deepEqual(setupAtTimeout(after(DEFAULT, 'NRKBBQRN'), null, 0, DEFAULT), { kind: 'previous', code: 'NRKBBQRN' });
  });

  test('in a series: the default setup, if the king rule allows it', () => {
    deepEqual(setupAtTimeout(after('NRKBBQRN'), 4, 0, DEFAULT), { kind: 'default', code: DEFAULT });
  });

  test('otherwise the mirror image of the previous one', () => {
    const mirrored = { kind: 'mirrored', code: 'NRQBBKRN' };
    deepEqual(setupAtTimeout(after(DEFAULT, 'NRKBBQRN'), 4, 0, DEFAULT), mirrored);
    deepEqual(setupAtTimeout(after('NRKBBQRN'), 4, 0, undefined), mirrored);
  });

  test('otherwise a random one', () => {
    equal(setupAtTimeout(after(DEFAULT, 'NRQBBKRN', 'NRKBBQRN'), 4, 0, DEFAULT), undefined);
  });
});
