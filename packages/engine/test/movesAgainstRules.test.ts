import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { fenFromSetups, makeUci, type NormalMove, Position, randomSetupCode, type Square } from 'rules';
import { type Random, seededRandom } from '../../rules/test/support/random.ts';
import type { FairyStockfish } from '../src/index.ts';
import { loadEngine } from './support/loadedEngine.ts';

/** Two programs written by different people have to agree on the rules, castling above all (Section 6, test 11). */

const GAMES = 800;
const MAX_HALFMOVES = 60;
const SCATTERED_POSITIONS = 15_000;

interface Seen {
  positions: number;
  withCastling: number;
  castledTowardsA: number;
  castledTowardsH: number;
  /** Positions in which a rook may castle although the other one of the same side stood nearer at the start. */
  farRookCastling: number;
}

const legalUcis = (position: Position): string[] => position.legalMoves().map(makeUci).sort();

/**
 * The engine's FEN in the words of the rules engine. It may name two rooks on one side of the king in the other
 * order, and it also names an en passant square if the capture is not legal; the moves are compared anyway.
 */
const comparable = (fen: string, isEnPassantLegal: boolean): string => {
  const fields = fen.split(' ');
  fields[2] = [...(fields[2] ?? '')].sort().join('');
  if (!isEnPassantLegal) fields[3] = '-';
  return fields.join(' ');
};

const compare = async (engine: FairyStockfish, position: Position): Promise<void> => {
  const fen = position.toFen();
  const isEnPassantLegal = fen.split(' ')[3] !== '-';
  equal(comparable(engine.fen(), isEnPassantLegal), comparable(fen, isEnPassantLegal));
  deepEqual([...(await engine.perft(1)).keys()].sort(), legalUcis(position), fen);
};

/** The 64 squares as in the FEN, from a8 to h1; an empty one is `1`. */
const squaresOf = (fen: string): string =>
  (fen.split(' ')[0] ?? '').replaceAll('/', '').replace(/\d/g, count => '1'.repeat(Number(count)));

const kingSquare = (position: Position): Square => {
  const index = squaresOf(position.toFen()).indexOf(position.turn === 'white' ? 'K' : 'k');
  return (index ^ 56) as Square;
};

/** Castling is rare in random play, so it is chosen often when it is there, and the king otherwise stays where it is. */
const chooseMove = (position: Position, random: Random): NormalMove => {
  const castling = position.castlingMoves()[0];
  if (castling && random.below(5) === 0) return { from: castling.kingFrom, to: castling.rookFrom };
  const moves = position.legalMoves();
  const king = kingSquare(position);
  const others = moves.filter(({ from }) => from !== king);
  return random.pick(others.length > 0 ? others : moves);
};

/** The rook on `square` is farther away than another one that stands on the same side of the king in `setup`. */
const isFarRook = (setup: string, file: number): boolean => {
  const king = setup.indexOf('K');
  const other = [...'01234567'].map(Number).find(rook => setup[rook] === 'R' && rook !== file) ?? king;
  return Math.sign(other - king) === Math.sign(file - king) && Math.abs(file - king) > Math.abs(other - king);
};

const playGame = async (engine: FairyStockfish, random: Random, seen: Seen): Promise<void> => {
  const setup = (): string => randomSetupCode(() => random.below(2 ** 30) / 2 ** 30);
  const setups = { white: setup(), black: setup() };
  const start = Position.fromFen(fenFromSetups(setups.white, setups.black));
  const moves: string[] = [];
  let position = start;
  engine.setPosition(start.toFen());
  await compare(engine, position);
  for (let ply = 0; ply < MAX_HALFMOVES && !position.end(); ply += 1) {
    const move = chooseMove(position, random);
    const castling = position.castlingMoves().find(({ rookFrom }) => rookFrom === move.to);
    if (castling?.direction === 'aSide') seen.castledTowardsA += 1;
    if (castling?.direction === 'hSide') seen.castledTowardsH += 1;
    if (castling && isFarRook(setups[position.turn], castling.rookFrom % 8)) seen.farRookCastling += 1;
    // Once through a FEN and once through the moves since the start, because the engine keeps the rights differently.
    if (ply % 2 === 0) engine.setPosition(position.toFen(), [makeUci(move)]);
    moves.push(makeUci(move));
    position = position.play(move);
    if (ply % 2 === 1) engine.setPosition(start.toFen(), moves);
    await compare(engine, position);
    seen.positions += 1;
    if (position.castlingMoves().length > 0) seen.withCastling += 1;
  }
};

test(`${GAMES} random games from random setups have the same legal moves and positions as in the rules engine`, async () => {
  const engine = await loadEngine();
  const random = seededRandom(3);
  const seen: Seen = { positions: 0, withCastling: 0, castledTowardsA: 0, castledTowardsH: 0, farRookCastling: 0 };
  for (let game = 0; game < GAMES; game += 1) await playGame(engine, random, seen);
  const summary = JSON.stringify(seen);
  equal(seen.positions > 20_000, true, summary);
  equal(seen.withCastling > 800, true, summary);
  equal(seen.castledTowardsA > 50 && seen.castledTowardsH > 50, true, summary);
  equal(seen.farRookCastling > 10, true, summary);
});

const FILES = [0, 1, 2, 3, 4, 5, 6, 7];

/** A king and two rooks of each colour somewhere on their back ranks and a few other pieces anywhere, or undefined if illegal. */
const scatteredPosition = (random: Random): Position | undefined => {
  const squares: string[] = Array.from({ length: 64 }, () => '1');
  for (let count = 1 + random.below(6); count > 0; count -= 1) {
    squares[8 + random.below(48)] = random.pick([...'qrbnpQRBNP']);
  }
  const rights = [['KRR', 56], ['krr', 0]].map(([pieces, firstSquare]) => {
    const files = random.shuffle(FILES).slice(0, 3);
    files.forEach((file, index) => (squares[Number(firstSquare) + file] = String(pieces).charAt(index)));
    const rooks = files.slice(1).filter(() => random.below(4) > 0);
    const letters = rooks.map(file => 'ABCDEFGH'.charAt(file)).join('');
    return pieces === 'krr' ? letters.toLowerCase() : letters;
  });
  if (random.below(3) === 0) squares[random.pick([0, 56]) + random.below(8)] = random.pick([...'qbnQBN']);
  const board = FILES.map(rank => squares.slice(rank * 8, rank * 8 + 8).join('')).join('/');
  try {
    return Position.fromFen(`${board} ${random.pick(['w', 'b'])} ${rights.join('') || '-'} - 0 1`);
  } catch {
    return undefined;
  }
};

test(`${SCATTERED_POSITIONS} positions with scattered pieces, and every castling move in them`, async () => {
  const engine = await loadEngine();
  const random = seededRandom(4);
  let castlings = 0;
  for (let compared = 0; compared < SCATTERED_POSITIONS; ) {
    const position = scatteredPosition(random);
    if (!position) continue;
    engine.setPosition(position.toFen());
    await compare(engine, position);
    for (const { kingFrom, rookFrom } of position.castlingMoves()) {
      const move = { from: kingFrom, to: rookFrom };
      engine.setPosition(position.toFen(), [makeUci(move)]);
      await compare(engine, position.play(move));
      castlings += 1;
    }
    compared += 1;
  }
  equal(castlings > 1000, true, `only ${castlings} castling moves were compared`);
});
