const CLASSICAL_SETUP = 'RNBQKBNR';

const sortLetters = (code: string): string => [...code].sort().join('');

export const isValidSetupCode = (code: string): boolean =>
  sortLetters(code) === sortLetters(CLASSICAL_SETUP);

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
