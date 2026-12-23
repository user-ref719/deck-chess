import { charToRole } from 'rules';

/** The classes by which Chessground's style sheet finds the image of a piece; capital letters are white pieces. */
export const pieceClass = (letter: string): string =>
  `${letter === letter.toUpperCase() ? 'white' : 'black'} ${charToRole(letter)}`;
