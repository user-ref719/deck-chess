import { isNormal, type NormalMove } from 'chessops/types';
import { parseUci } from 'chessops/util';

export { makeUci } from 'chessops/util';

export const parseUciMove = (uci: string): NormalMove | undefined => {
  const move = parseUci(uci);
  return move && isNormal(move) ? move : undefined;
};
