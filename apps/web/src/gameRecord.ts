import { Game, type GameEnd, type NormalMove, type Position } from 'rules';
import { type BoardKey, shownSquares } from './boardMoves.ts';

/** How the player to move may claim a draw: at once, by announcing one of `moves`, or not at all. */
export interface DrawClaim {
  forPosition: boolean;
  moves: readonly NormalMove[];
}

/** A position of the game and the move that led to it. */
export interface Moment {
  position: Position;
  /** Undefined at the start of the game. */
  lastMove: [BoardKey, BoardKey] | undefined;
}

/** Everything the screen shows about a game at one moment. */
export interface GameSnapshot {
  position: Position;
  legalMoves: readonly NormalMove[];
  sans: readonly string[];
  /** Every position so far: first the start, then one after each move. */
  moments: readonly Moment[];
  claim: DrawClaim;
  end: GameEnd | undefined;
}

/** A game that is played in this browser or shown in it, move by move. */
export class GameRecord {
  readonly #game: Game;
  readonly #sans: string[] = [];
  readonly #moments: Moment[];

  constructor(start: Position) {
    this.#game = new Game(start);
    this.#moments = [{ position: start, lastMove: undefined }];
  }

  play(move: NormalMove): void {
    const before = this.#game.position;
    this.#game.play(move);
    this.#sans.push(before.toSan(move));
    this.#moments.push({ position: this.#game.position, lastMove: shownSquares(before, move) });
  }

  /** Claims for the position on the board or, if `nextMove` is given, for the one it would create. */
  claimDraw(nextMove?: NormalMove): void {
    this.#game.claimDraw(this.#game.position.turn, nextMove);
  }

  snapshot(): GameSnapshot {
    const { position } = this.#game;
    const end = this.#game.end();
    const legalMoves = end ? [] : position.legalMoves();
    return {
      position,
      legalMoves,
      sans: [...this.#sans],
      moments: [...this.#moments],
      claim: {
        forPosition: this.#game.claimableDraw(position.turn) !== undefined,
        moves: legalMoves.filter(move => this.#game.claimableDraw(position.turn, move) !== undefined),
      },
      end,
    };
  }
}
