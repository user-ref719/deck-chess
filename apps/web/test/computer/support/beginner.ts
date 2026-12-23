import { type NormalMove, type Position } from 'rules';

/**
 * Somebody who has just learned the rules: sees a mate in one, what can be taken now and whether the moved
 * piece could be taken back, but no other threat and no plan.
 */

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** The value of the piece on every square, from a1 to h8. */
const valuesOn = (position: Position): number[] => {
  const [board = ''] = position.toFen().split(' ');
  const rows = board.replace(/\d/g, count => ' '.repeat(Number(count))).split('/').reverse();
  return [...rows.join('')].map(piece => VALUES[piece.toLowerCase()] ?? 0);
};

export const beginnerMove = (position: Position, random: () => number): NormalMove => {
  const values = valuesOn(position);
  const castlings = position.castlingMoves().map(({ rookFrom }) => rookFrom);
  const attractionOf = (move: NormalMove): number => {
    const after = position.play(move);
    if (after.end()?.reason === 'checkmate') return Infinity;
    if (after.end()) return -Infinity;
    if (castlings.includes(move.to)) return 0.5;
    const canBeTaken = after.legalMoves().some(({ to }) => to === move.to);
    const gain = (values[move.to] ?? 0) + (move.promotion === 'queen' ? 8 : 0);
    return gain - (canBeTaken ? (values[move.from] ?? 0) : 0) + random() * 0.9;
  };
  const moves = position.legalMoves().map(move => ({ move, attraction: attractionOf(move) }));
  const best = moves.reduce((leader, other) => (other.attraction > leader.attraction ? other : leader));
  return best.move;
};
