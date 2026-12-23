import {
  barredKingFiles,
  FILES,
  kingFile,
  mirroredSetup,
  otherPlayer,
  type PlayedGame,
  type PlayerNumber,
  randomSetupCode,
  type SeriesLength,
} from 'rules';
import type { Level } from './levels.ts';

/** How the computer chooses its setup (Section 8.3 of DESIGN.md). */

export const COMPUTER: PlayerNumber = 1;
const PLAYER = otherPlayer(COMPUTER);

const LISTED_SETUPS = [
  'KBBNNRRQ KBNNRQRB KBBRNQRN KNBRNRQB KNNRRQBB KBNRBNRQ KBNBRQNR KQNNRRBB',
  'BKBRRQNN BKNQRNRB NKNRBRQB NKBRNQRB NKBRRQNB BKNRBNRQ NKNRQBRB NKQRRBBN',
  'NBKNQRRB NBKNRRQB NBKNRQRB BNKNRRQB NNKRRQBB BNKNQRRB BNKNRQRB NRKNBRQB',
  'BRBKNRQN BRBKNQRN BQBKNRRN BNBKRRQN BRBKRQNN BRBKQRNN BRBKRNQN',
].flatMap(row => row.split(' '));

export const COMPUTER_SETUPS: readonly string[] = [...LISTED_SETUPS, ...LISTED_SETUPS.map(mirroredSetup)];

/** Everything the computer may know when it chooses: there is no place here for the player's new setup. */
export interface KnownBeforehand {
  level: Level;
  seriesLength: SeriesLength | null;
  /** Finished games only, whose setups both sides have seen. */
  games: readonly PlayedGame[];
}

/** From -1 for the a-file to 1 for the h-file. */
const sideOf = (file: number): number => (2 * file) / (FILES.length - 1) - 1;

const sum = (numbers: readonly number[]): number => numbers.reduce((total, number) => total + number, 0);

/** Below 0 if the heavy pieces and bishops of a setup aim at the a-side on the whole, above 0 for the h-side. */
export const aimOf = (code: string): number => {
  const aims = [...code].flatMap((piece, file) => {
    if (piece === 'R' || piece === 'Q') return [sideOf(file)];
    // A bishop's long diagonal leads to the other side of the board.
    return piece === 'B' ? [-sideOf(file)] : [];
  });
  return sum(aims) / aims.length;
};

/** Players prefer these files for their king. */
const GOOD_FILES = [0, 1, 6, 7];
const GOOD_FILE_WEIGHT = 3;

/** Where the player's king is likely to stand next: from -1 for the a-side to 1 for the h-side. */
export const expectedKingSide = ({ games, seriesLength }: Omit<KnownBeforehand, 'level'>): number => {
  const barred = barredKingFiles(games, seriesLength, PLAYER);
  const earlier = games.map(({ setups }) => kingFile(setups[PLAYER]));
  const weights = FILES.map(file => {
    if (barred.includes(file)) return 0;
    const habit = earlier.filter(used => used === file).length;
    return (GOOD_FILES.includes(file) ? GOOD_FILE_WEIGHT : 1) + habit;
  });
  const total = sum(weights);
  return total === 0 ? 0 : sum(weights.map((weight, file) => weight * Math.sign(sideOf(file)))) / total;
};

const LARGEST_PREFERENCE = 0.5;

const pickWeighted = <T>(items: readonly T[], weightOf: (item: T) => number, random: () => number): T => {
  let left = random() * sum(items.map(weightOf));
  const picked = items.find(item => (left -= weightOf(item)) < 0) ?? items.at(-1);
  if (picked === undefined) throw new Error('There is nothing to pick from');
  return picked;
};

export const chooseComputerSetup = (known: KnownBeforehand, random: () => number): string => {
  const { level, games, seriesLength } = known;
  const barred = barredKingFiles(games, seriesLength, COMPUTER);
  if (level <= 2) return randomSetupCode(random, barred);
  const allowed = COMPUTER_SETUPS.filter(code => !barred.includes(kingFile(code)));
  const kingSide = level >= 4 ? expectedKingSide(known) : 0;
  return pickWeighted(
    allowed,
    code => {
      const sameFile = allowed.filter(other => kingFile(other) === kingFile(code)).length;
      return (1 + LARGEST_PREFERENCE * kingSide * aimOf(code)) / sameFile;
    },
    random,
  );
};
