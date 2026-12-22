import { Game, type GameEnd, type NormalMove, Position, randomSetupCode } from 'rules';
import { type BoardKey, shownSquares } from './boardMoves.ts';

/** How the player to move may claim a draw: at once, by announcing one of `moves`, or not at all. */
export interface DrawClaim {
  forPosition: boolean;
  moves: readonly NormalMove[];
}

/** Everything the screen shows about a game at one moment. */
export interface GameSnapshot {
  position: Position;
  legalMoves: readonly NormalMove[];
  sans: readonly string[];
  lastMove: [BoardKey, BoardKey] | undefined;
  claim: DrawClaim;
  end: GameEnd | undefined;
}

/** A game between two people who share one browser. */
export class LocalGame {
  readonly #game: Game;
  readonly #sans: string[] = [];
  #lastMove: [BoardKey, BoardKey] | undefined;

  constructor(start: Position) {
    this.#game = new Game(start);
  }

  static withRandomSetups(): LocalGame {
    return new LocalGame(Position.fromSetups(randomSetupCode(), randomSetupCode()));
  }

  play(move: NormalMove): void {
    const before = this.#game.position;
    this.#game.play(move);
    this.#sans.push(before.toSan(move));
    this.#lastMove = shownSquares(before, move);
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
      lastMove: this.#lastMove,
      claim: {
        forPosition: this.#game.claimableDraw(position.turn) !== undefined,
        moves: legalMoves.filter(move => this.#game.claimableDraw(position.turn, move) !== undefined),
      },
      end,
    };
  }
}
