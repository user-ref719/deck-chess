import type { Color, NormalMove } from 'chessops/types';
import { Position, type PositionEnd } from './position.ts';

export type ClaimableDraw = 'threefoldRepetition' | 'fiftyMoveRule';

export type GameEnd =
  | PositionEnd
  | { reason: ClaimableDraw | 'fivefoldRepetition' | 'seventyFiveMoveRule'; winner: undefined };

const CLAIMABLE = { occurrences: 3, halfmoves: 2 * 50 };
const AUTOMATIC = { occurrences: 5, halfmoves: 2 * 75 };

/** Board, turn, castling rights and en passant square; the move counters do not matter. */
const repetitionKey = (position: Position): string => position.toFen().split(' ', 4).join(' ');

/** A position together with the history that the draw rules need. */
export class Game {
  #position: Position;
  #claimedDraw: ClaimableDraw | undefined;
  readonly #occurrences = new Map<string, number>();

  constructor(start: Position) {
    this.#position = start;
    this.#recordPosition();
  }

  get position(): Position {
    return this.#position;
  }

  play(move: NormalMove): void {
    if (this.end()) throw new Error('The game is over');
    this.#position = this.#position.play(move);
    this.#recordPosition();
  }

  end(): GameEnd | undefined {
    const positionEnd = this.#position.end();
    if (positionEnd) return positionEnd;
    if (this.#claimedDraw) return { reason: this.#claimedDraw, winner: undefined };
    if (this.#occurrencesOf(this.#position) >= AUTOMATIC.occurrences) {
      return { reason: 'fivefoldRepetition', winner: undefined };
    }
    if (this.#position.halfmoves >= AUTOMATIC.halfmoves) return { reason: 'seventyFiveMoveRule', winner: undefined };
    return undefined;
  }

  /**
   * The draw that `player` may claim now, either for the position on the board or, if `nextMove` is
   * given, for the position that this move will create.
   */
  claimableDraw(player: Color, nextMove?: NormalMove): ClaimableDraw | undefined {
    if (this.end() || player !== this.#position.turn) return undefined;
    const claimed = nextMove ? this.#position.play(nextMove) : this.#position;
    if (claimed.end()?.reason === 'checkmate') return undefined;
    const occurrences = this.#occurrencesOf(claimed) + (nextMove ? 1 : 0);
    if (occurrences >= CLAIMABLE.occurrences) return 'threefoldRepetition';
    if (claimed.halfmoves >= CLAIMABLE.halfmoves) return 'fiftyMoveRule';
    return undefined;
  }

  /** Ends the game. As in the FIDE Laws, `nextMove` is only announced, not played. */
  claimDraw(player: Color, nextMove?: NormalMove): void {
    const draw = this.claimableDraw(player, nextMove);
    if (!draw) throw new Error('No draw can be claimed');
    this.#claimedDraw = draw;
  }

  #occurrencesOf(position: Position): number {
    return this.#occurrences.get(repetitionKey(position)) ?? 0;
  }

  #recordPosition(): void {
    this.#occurrences.set(repetitionKey(this.#position), this.#occurrencesOf(this.#position) + 1);
  }
}
