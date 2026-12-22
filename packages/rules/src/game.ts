import type { NormalMove } from 'chessops/types';
import { Position } from './position.ts';

export type ClaimableDraw = 'threefoldRepetition' | 'fiftyMoveRule';

const FIFTY_MOVES_IN_HALFMOVES = 100;

/** Board, turn, castling rights and en passant square; the move counters do not matter. */
const repetitionKey = (position: Position): string => position.toFen().split(' ', 4).join(' ');

/** A position together with the history that the repetition rule needs. */
export class Game {
  #position: Position;
  readonly #occurrences = new Map<string, number>();

  constructor(start: Position) {
    this.#position = start;
    this.#countPosition();
  }

  get position(): Position {
    return this.#position;
  }

  play(move: NormalMove): void {
    if (this.#position.end()) throw new Error('The game is over');
    this.#position = this.#position.play(move);
    this.#countPosition();
  }

  claimableDraw(): ClaimableDraw | undefined {
    if (this.#position.end()) return undefined;
    if ((this.#occurrences.get(repetitionKey(this.#position)) ?? 0) >= 3) return 'threefoldRepetition';
    if (this.#position.halfmoves >= FIFTY_MOVES_IN_HALFMOVES) return 'fiftyMoveRule';
    return undefined;
  }

  #countPosition(): void {
    const key = repetitionKey(this.#position);
    this.#occurrences.set(key, (this.#occurrences.get(key) ?? 0) + 1);
  }
}
