import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { SquareSet } from 'chessops/squareSet';
import type { NormalMove } from 'chessops/types';
import { fenFromSetups, makeUci, Position } from '../src/index.ts';
import { legalUcis } from './support/moves.ts';
import { type Random, seededRandom } from './support/random.ts';

const GAMES = 300;
const MAX_HALFMOVES = 120;
const SCATTERED_POSITIONS = 5000;

/** Counted from a8, as in FEN. */
const BETWEEN_KING_AND_ROOKS = [1, 2, 3, 5, 6, 57, 58, 59, 61, 62];

const chessFromFen = (fen: string): Chess => Chess.fromSetup(parseFen(fen).unwrap()).unwrap();

const referenceUcis = (chess: Chess): string[] => {
  const ucis: string[] = [];
  for (const [from, targets] of chess.allDests()) {
    for (const to of targets) {
      const promotes = chess.board.pawn.has(from) && SquareSet.backranks().has(to);
      for (const promotion of promotes ? ['q', 'r', 'b', 'n'] : ['']) ucis.push(makeUci({ from, to }) + promotion);
    }
  }
  return ucis.sort();
};

/** chessops writes `KQkq`; with rooks on the a- and h-files that is `HAha` in Shredder-FEN. */
const referenceFen = (chess: Chess): string => {
  const fields = makeFen(chess.toSetup()).split(' ');
  fields[2] = (fields[2] ?? '').replace(/[KQkq]/g, letter => ({ K: 'H', Q: 'A', k: 'h', q: 'a' })[letter] ?? '');
  return fields.join(' ');
};

const assertSamePosition = (position: Position, chess: Chess): void => {
  const fen = referenceFen(chess);
  equal(position.toFen(), fen);
  deepEqual(legalUcis(position), referenceUcis(chess), fen);
  equal(position.isCheck(), chess.isCheck(), fen);
  const outcome = chess.outcome();
  deepEqual(position.end()?.winner, outcome?.winner, fen);
  equal(position.end() !== undefined, outcome !== undefined, fen);
};

const assertSameMove = (position: Position, chess: Chess, move: NormalMove): void => {
  const san = makeSan(chess, move);
  equal(position.toSan(move), san);
  equal(makeUci(position.parseSan(san) ?? { from: 0, to: 0 }), makeUci(move), san);
};

/** King on the e-file and rooks in the corners, everything else in random order. */
const classicalKingAndRooks = (random: Random): string => {
  const [b, c, d, f, g] = random.shuffle([...'QBBNN']);
  return `R${b}${c}${d}K${f}${g}R`;
};

/** Castling kings and rooks with other pieces scattered anywhere, or undefined if illegal. */
const scatteredFen = (random: Random): string | undefined => {
  const squares: string[] = Array.from({ length: 64 }, () => '1');
  for (let count = 2 + random.below(9); count > 0; count--) {
    if (random.below(4) === 0) squares[random.pick(BETWEEN_KING_AND_ROOKS)] = random.pick([...'qbnQBN']);
    else squares[8 + random.below(48)] = random.pick([...'qrbnpQRBNP']);
  }
  for (const [index, piece] of [[0, 'r'], [4, 'k'], [7, 'r'], [56, 'R'], [60, 'K'], [63, 'R']] as const) {
    squares[index] = piece;
  }
  const board = Array.from({ length: 8 }, (_, rank) => squares.slice(rank * 8, rank * 8 + 8).join('')).join('/');
  const rights = [...'KQkq'].filter(() => random.below(4) > 0).join('') || '-';
  const fen = `${board} ${random.pick(['w', 'b'])} ${rights} - 0 1`;
  return Chess.fromSetup(parseFen(fen).unwrap()).isOk ? fen : undefined;
};

describe('the engine agrees with chessops when king and rooks stand classically', () => {
  test(`${GAMES} random games`, () => {
    const random = seededRandom(1);
    let positions = 0;
    let castlings = 0;
    for (let game = 0; game < GAMES; game++) {
      const fen = fenFromSetups(classicalKingAndRooks(random), classicalKingAndRooks(random));
      let position = Position.fromFen(fen);
      const chess = chessFromFen(fen);
      assertSamePosition(position, chess);
      for (let ply = 0; ply < MAX_HALFMOVES && !position.end(); ply++) {
        const castling = position.castlingMoves()[0];
        // Castling is rare in random play, so take it half of the time when it is there.
        const castles = castling && random.below(2) === 0;
        const move = castles
          ? { from: castling.kingFrom, to: castling.rookFrom }
          : random.pick(position.legalMoves());
        if (castles) castlings++;
        assertSameMove(position, chess, move);
        position = position.play(move);
        chess.play(move);
        assertSamePosition(position, chess);
        positions++;
      }
    }
    equal(positions > 10_000, true, `only ${positions} positions were compared`);
    equal(castlings > 50, true, `only ${castlings} castling moves were played`);
  });

  test(`${SCATTERED_POSITIONS} scattered positions, with every move played`, () => {
    const random = seededRandom(2);
    let compared = 0;
    while (compared < SCATTERED_POSITIONS) {
      const fen = scatteredFen(random);
      if (!fen) continue;
      const position = Position.fromFen(fen);
      const chess = chessFromFen(fen);
      assertSamePosition(position, chess);
      for (const move of position.legalMoves()) {
        const after = chess.clone();
        after.play(move);
        equal(position.play(move).toFen(), referenceFen(after), `${fen} ${makeUci(move)}`);
      }
      compared++;
    }
  });
});
