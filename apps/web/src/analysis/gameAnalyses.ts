import type { SearchLimits } from 'engine';
import type { Engine } from './engine.ts';
import type { Evaluation } from './evaluation.ts';
import type { FairPlay } from './liveGames.ts';
import { type Evaluations, type Judgement, judgements, reviewedGame, type ReviewedGame } from './reviewedGame.ts';
import { endScore } from './score.ts';

export interface GameReview {
  game: ReviewedGame;
  evaluations: Evaluations;
}

/** `paused` means that an online game is running; `failed` that the engine could not be loaded. */
export type AnalysisState = 'working' | 'done' | 'paused' | 'failed';

/** Everything the screen shows about the analyses; a new object after every change. */
export interface AnalysesView {
  state: AnalysisState;
  /** By the PGN of the game. Empty while an online game is running, so that nothing can be shown by mistake. */
  reviews: ReadonlyMap<string, GameReview>;
}

/** What the board and the move list show of a finished game. */
export interface ReviewedPosition {
  /** `unknown` as long as the engine has not looked at it; undefined if nothing about it may be shown. */
  evaluation: Evaluation | 'unknown' | undefined;
  judgements: readonly (Judgement | undefined)[];
}

export const reviewedPosition = ({ reviews }: AnalysesView, pgn: string | undefined, shown: number): ReviewedPosition => {
  const review = pgn === undefined ? undefined : reviews.get(pgn);
  if (!review) return { evaluation: undefined, judgements: [] };
  return { evaluation: review.evaluations[shown] ?? 'unknown', judgements: judgements(review.game, review.evaluations) };
};

export interface AnalysisProgress {
  /** Whether the positions of the game on the board are counted, or those of all games. */
  isThisGame: boolean;
  done: number;
  total: number;
}

/** What is left to do, first of all for the game with this PGN. Undefined if nothing is being done. */
export const analysisProgress = ({ state, reviews }: AnalysesView, pgn: string): AnalysisProgress | undefined => {
  if (state !== 'working') return undefined;
  const count = (games: Iterable<GameReview>): Omit<AnalysisProgress, 'isThisGame'> => {
    const evaluations = [...games].flatMap(review => review.evaluations);
    return { done: evaluations.filter(evaluation => evaluation).length, total: evaluations.length };
  };
  const review = reviews.get(pgn);
  const thisGame = count(review ? [review] : []);
  if (thisGame.done < thisGame.total) return { isThisGame: true, ...thisGame };
  return { isThisGame: false, ...count(reviews.values()) };
};

/** Counted in nodes, so that slow and fast devices come to the same result. */
export const START_LIMITS: SearchLimits = { nodes: 2_000_000 };
export const MOVE_LIMITS: SearchLimits = { nodes: 300_000 };

interface Task {
  pgn: string;
  review: GameReview;
  index: number;
}

/** Looks at all positions of the finished games of a room or series, one after the other. */
export class GameAnalyses {
  readonly #engine: Engine;
  readonly #fairPlay: FairPlay;
  readonly #onchange: (view: AnalysesView) => void;
  readonly #endSubscription: () => void;
  /** In the order in which the games were played. */
  #reviews = new Map<string, GameReview>();
  #isWorking = false;
  #hasFailed = false;
  #isClosed = false;

  constructor(engine: Engine, fairPlay: FairPlay, onchange: (view: AnalysesView) => void) {
    this.#engine = engine;
    this.#fairPlay = fairPlay;
    this.#onchange = onchange;
    this.#endSubscription = fairPlay.subscribe(() => this.#continue());
  }

  get view(): AnalysesView {
    if (this.#fairPlay.isGameRunning) return { state: 'paused', reviews: new Map() };
    const state = this.#hasFailed ? 'failed' : this.#nextTask() ? 'working' : 'done';
    return { state, reviews: new Map(this.#reviews) };
  }

  /** From now on these finished games are analysed. What is already known about them is kept. */
  show(pgns: readonly string[]): void {
    const reviews = new Map<string, GameReview>();
    for (const pgn of pgns) {
      const known = this.#reviews.get(pgn);
      const game = known?.game ?? reviewedGame(pgn);
      if (game) reviews.set(pgn, known ?? { game, evaluations: game.positions.map(() => undefined) });
    }
    if ([...reviews.keys()].join() === [...this.#reviews.keys()].join()) return;
    this.#reviews = reviews;
    this.#continue();
  }

  /** After the engine could not be loaded. */
  retry(): void {
    this.#hasFailed = false;
    this.#continue();
  }

  close(): void {
    this.#isClosed = true;
    this.#endSubscription();
    this.#engine.close();
  }

  #continue(): void {
    if (this.#isClosed) return;
    this.#onchange(this.view);
    if (!this.#isWorking) void this.#work();
  }

  async #work(): Promise<void> {
    this.#isWorking = true;
    while (!this.#isClosed && !this.#hasFailed && !this.#fairPlay.isGameRunning) {
      const task = this.#nextTask();
      if (!task) break;
      try {
        const evaluation = await this.#evaluate(task);
        if (evaluation) this.#keep(task, evaluation);
      } catch {
        this.#hasFailed = true;
      }
      if (!this.#isClosed) this.#onchange(this.view);
    }
    this.#isWorking = false;
  }

  /** All starting positions first, because they compare the setups; the latest game always comes first. */
  #nextTask(): Task | undefined {
    const games = [...this.#reviews].reverse();
    const start = games.find(([, { evaluations }]) => !evaluations[0]);
    if (start) return { pgn: start[0], review: start[1], index: 0 };
    for (const [pgn, review] of games) {
      const index = review.evaluations.indexOf(undefined);
      if (index >= 0) return { pgn, review, index };
    }
    return undefined;
  }

  async #evaluate({ review, index }: Task): Promise<Evaluation | undefined> {
    const { startFen, positions, moves } = review.game;
    const position = positions[index];
    if (!position) throw new Error(`The game has no position ${index}`);
    const score = endScore(position);
    if (score) return { depth: 0, lines: [], score };
    return this.#engine.search({
      startFen,
      moves: moves.slice(0, index),
      turn: position.turn,
      lineCount: 1,
      limits: index === 0 ? START_LIMITS : MOVE_LIMITS,
    });
  }

  #keep({ pgn, index }: Task, evaluation: Evaluation): void {
    const review = this.#reviews.get(pgn);
    if (!review) return;
    const evaluations = review.evaluations.map((known, place) => (place === index ? evaluation : known));
    this.#reviews.set(pgn, { ...review, evaluations });
  }
}
