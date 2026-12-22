import { makeUci, type NormalMove, parseUciMove, type Position } from '../../src/index.ts';

export const uci = (text: string): NormalMove => {
  const move = parseUciMove(text);
  if (!move) throw new Error(`Not a UCI move: ${text}`);
  return move;
};

export const playAll = (start: Position, moves: string): Position =>
  moves.split(' ').reduce((position, move) => position.play(uci(move)), start);

export const legalUcis = (position: Position): string[] => position.legalMoves().map(makeUci).sort();

export const castlingUcis = (position: Position): string[] =>
  position
    .castlingMoves()
    .map(({ kingFrom, rookFrom }) => makeUci({ from: kingFrom, to: rookFrom }))
    .sort();
