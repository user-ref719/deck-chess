import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSan, parseSan } from 'chessops/san';
import { SquareSet } from 'chessops/squareSet';
import { type Color, isNormal, type NormalMove, type Role, type Square } from 'chessops/types';
import { makeUci } from 'chessops/util';
import {
  type CastlingMove,
  formatCastlingRights,
  keepUsableRights,
  legalCastlingMoves,
  playCastling,
  rightsAfterMove,
} from './castling.ts';
import { fenFromSetups } from './setupCode.ts';

export type PositionEnd =
  | { reason: 'checkmate'; winner: Color }
  | { reason: 'stalemate' | 'insufficientMaterial'; winner: undefined };

const PROMOTION_ROLES: Role[] = ['queen', 'rook', 'bishop', 'knight'];

const SAN_CASTLING = /^O-O(-O)?[+#]?$/;

const asMove = ({ kingFrom, rookFrom }: CastlingMove): NormalMove => ({ from: kingFrom, to: rookFrom });

/**
 * An immutable Deck Chess position. Castling is always encoded as "king captures own rook".
 *
 * The wrapped chessops position is kept without castling rights, so that it handles every standard
 * rule while castling is left entirely to `castling.ts`.
 */
export class Position {
  readonly #chess: Chess;
  readonly #castlingRights: SquareSet;

  private constructor(chess: Chess, castlingRights: SquareSet) {
    this.#chess = chess;
    this.#castlingRights = castlingRights;
  }

  static fromSetups(whiteCode: string, blackCode: string): Position {
    return Position.fromFen(fenFromSetups(whiteCode, blackCode));
  }

  /** Accepts both Shredder-FEN (`HAha`) and classical (`KQkq`) castling fields. */
  static fromFen(fen: string): Position {
    const setup = parseFen(fen).unwrap();
    const chess = Chess.fromSetup({ ...setup, castlingRights: SquareSet.empty() }).unwrap();
    return new Position(chess, keepUsableRights(setup.board, setup.castlingRights));
  }

  get turn(): Color {
    return this.#chess.turn;
  }

  /** Half-moves since the last capture or pawn move. */
  get halfmoves(): number {
    return this.#chess.halfmoves;
  }

  /** The number of the next move, as it stands in the move list. */
  get fullmoves(): number {
    return this.#chess.fullmoves;
  }

  toFen(): string {
    const fields = makeFen(this.#chess.toSetup()).split(' ');
    fields[2] = formatCastlingRights(this.#castlingRights);
    return fields.join(' ');
  }

  castlingMoves(): CastlingMove[] {
    return legalCastlingMoves(this.#chess, this.#castlingRights);
  }

  /** Legal destinations per origin square; a castling king has its own rook as destination. */
  dests(): Map<Square, SquareSet> {
    const dests = this.#chess.allDests();
    for (const { kingFrom, rookFrom } of this.castlingMoves()) {
      dests.set(kingFrom, (dests.get(kingFrom) ?? SquareSet.empty()).with(rookFrom));
    }
    return dests;
  }

  legalMoves(): NormalMove[] {
    const moves: NormalMove[] = [];
    for (const [from, targets] of this.dests()) {
      const isPawn = this.#chess.board.pawn.has(from);
      for (const to of targets) {
        if (isPawn && SquareSet.backranks().has(to)) {
          moves.push(...PROMOTION_ROLES.map(promotion => ({ from, to, promotion })));
        } else moves.push({ from, to });
      }
    }
    return moves;
  }

  isLegal(move: NormalMove): boolean {
    return this.#findCastling(move) !== undefined || this.#chess.isLegal(move);
  }

  play(move: NormalMove): Position {
    const castling = this.#findCastling(move);
    if (!castling && !this.#chess.isLegal(move)) throw new Error(`Illegal move: ${makeUci(move)}`);
    const rights = rightsAfterMove(this.#chess, this.#castlingRights, move);
    const chess = this.#chess.clone();
    if (castling) playCastling(chess, castling);
    else chess.play(move);
    return new Position(chess, rights);
  }

  isCheck(): boolean {
    return this.#chess.isCheck();
  }

  /** Whether `color` has the pieces to give checkmate if the opponent plays as badly as possible. */
  hasMatingMaterial(color: Color): boolean {
    return !this.#chess.hasInsufficientMaterial(color);
  }

  /**
   * How this position by itself ends the game, if it does; `Game` adds the draws that depend on
   * move counts and history. Castling can be ignored here: whenever it is legal, the king may also
   * step onto the square it passes over.
   */
  end(): PositionEnd | undefined {
    if (this.#chess.isCheckmate()) {
      return { reason: 'checkmate', winner: this.turn === 'white' ? 'black' : 'white' };
    }
    if (this.#chess.isStalemate()) return { reason: 'stalemate', winner: undefined };
    if (this.#chess.isInsufficientMaterial()) return { reason: 'insufficientMaterial', winner: undefined };
    return undefined;
  }

  toSan(move: NormalMove): string {
    const castling = this.#findCastling(move);
    if (!castling) {
      if (!this.#chess.isLegal(move)) throw new Error(`Illegal move: ${makeUci(move)}`);
      return makeSan(this.#chess, move);
    }
    const after = this.play(move);
    const suffix = after.end()?.reason === 'checkmate' ? '#' : after.isCheck() ? '+' : '';
    return (castling.direction === 'hSide' ? 'O-O' : 'O-O-O') + suffix;
  }

  /** The legal move written as `san`, or undefined if there is none. */
  parseSan(san: string): NormalMove | undefined {
    const castlingMatch = SAN_CASTLING.exec(san);
    if (castlingMatch) {
      const direction = castlingMatch[1] ? 'aSide' : 'hSide';
      const castling = this.castlingMoves().find(candidate => candidate.direction === direction);
      return castling && asMove(castling);
    }
    const move = parseSan(this.#chess, san);
    return move && isNormal(move) ? move : undefined;
  }

  #findCastling(move: NormalMove): CastlingMove | undefined {
    if (move.promotion || !this.#chess.board.king.has(move.from)) return undefined;
    return this.castlingMoves().find(({ rookFrom }) => rookFrom === move.to);
  }
}
