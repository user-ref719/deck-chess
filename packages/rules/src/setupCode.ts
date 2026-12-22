export const CLASSICAL_SETUP = 'RNBQKBNR';

const sortLetters = (code: string): string => [...code].sort().join('');

export const isValidSetupCode = (code: string): boolean =>
  sortLetters(code) === sortLetters(CLASSICAL_SETUP);

export const hasSameColoredBishops = (code: string): boolean =>
  (code.indexOf('B') + code.lastIndexOf('B')) % 2 === 0;

export const isKingBetweenRooks = (code: string): boolean => {
  const king = code.indexOf('K');
  return code.indexOf('R') < king && king < code.lastIndexOf('R');
};

const rookFiles = (code: string): string =>
  [...'ABCDEFGH'].filter((_, file) => code[file] === 'R').join('');

/** Names every rook in the castling field; reading the FEN drops the ones that can never castle. */
export const fenFromSetups = (whiteCode: string, blackCode: string): string => {
  for (const code of [whiteCode, blackCode]) {
    if (!isValidSetupCode(code)) throw new Error(`Invalid setup code: ${code}`);
  }
  const board = `${blackCode.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${whiteCode}`;
  const castling = rookFiles(whiteCode) + rookFiles(blackCode).toLowerCase();
  return `${board} w ${castling} - 0 1`;
};

export const FILES: readonly number[] = Array.from(CLASSICAL_SETUP, (_, file) => file);

/** Counted from 0 for the a-file. */
export const kingFile = (code: string): number => code.indexOf('K');

export const mirroredSetup = (code: string): string => [...code].reverse().join('');

/**
 * Every distinct setup whose king is not on one of `barredKingFiles` is equally likely. `random` returns
 * numbers from 0 up to, but not including, 1.
 */
export const randomSetupCode = (
  random: () => number = Math.random,
  barredKingFiles: readonly number[] = [],
): string => {
  const take = <T>(items: T[]): T[] => items.splice(Math.floor(random() * items.length), 1);
  const [king] = take(FILES.filter(file => !barredKingFiles.includes(file)));
  if (king === undefined) throw new Error('No file is left for the king');
  const others = [...CLASSICAL_SETUP.replace('K', '')];
  return FILES.map(file => (file === king ? 'K' : take(others).join(''))).join('');
};
