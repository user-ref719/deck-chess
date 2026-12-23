import { CLASSICAL_SETUP, fenFromSetups, type Position } from 'rules';
import type { Engine } from '../analysis/engine.ts';
import type { Evaluation } from '../analysis/evaluation.ts';
import type { Clock } from '../online/network.ts';
import { REVEAL_MS } from '../reveal.ts';
import { type Level, STRENGTHS } from './levels.ts';
import { chooseMove, type MoveChoice } from './moveChoice.ts';

/** An answer that came sooner would look as if nobody had thought about it. It is drawn between these two. */
const SHORTEST_PAUSE_MS = 600;
const LONGEST_PAUSE_MS = 1200;
/** The first move waits until both setups have been turned over, and a moment longer. */
const FIRST_PAUSE_MS = REVEAL_MS + 250;
/** On a very slow device the engine may miss its own time limit. Then the best move so far has to do. */
const LATEST_ANSWER_MS = 1800;

export interface PositionToAnswer {
  startFen: string;
  /** In UCI notation. */
  moves: readonly string[];
  /** The position after `moves`. */
  position: Position;
}

/** The engine as an opponent: it takes its time, and then plays as well as its level allows. */
export class ComputerOpponent {
  readonly #engine: Engine;
  readonly #clock: Clock;
  readonly #random: () => number;

  constructor(engine: Engine, clock: Clock, random: () => number = Math.random) {
    this.#engine = engine;
    this.#clock = clock;
    this.#random = random;
  }

  /** Loads the engine, so that the first move does not have to wait for it. */
  prepare(): void {
    const startFen = fenFromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP);
    const request = { startFen, moves: [], turn: 'white', lineCount: 1, limits: { depth: 1 } } as const;
    // If it cannot be loaded, the first move will tell.
    this.#engine.search(request).catch(() => {});
  }

  /** Undefined if it was stopped. Fails if the engine cannot be loaded. */
  async answer(question: PositionToAnswer, level: Level): Promise<MoveChoice | undefined> {
    const startedAt = this.#clock.now();
    const isFirstMove = question.moves.length === 0;
    const pauseMs = isFirstMove
      ? FIRST_PAUSE_MS
      : SHORTEST_PAUSE_MS + this.#random() * (LONGEST_PAUSE_MS - SHORTEST_PAUSE_MS);
    const evaluation = await this.#evaluate(question, level);
    if (!evaluation) return undefined;
    const pauseLeftMs = startedAt + pauseMs - this.#clock.now();
    if (pauseLeftMs > 0) await new Promise<void>(finish => void this.#clock.after(pauseLeftMs, finish));
    return chooseMove(question.position, evaluation, STRENGTHS[level], this.#random);
  }

  stop(): void {
    this.#engine.stop();
  }

  close(): void {
    this.#engine.close();
  }

  #evaluate({ startFen, moves, position }: PositionToAnswer, level: Level): Promise<Evaluation | undefined> {
    const { lineCount, limits } = STRENGTHS[level];
    return new Promise((finish, fail) => {
      let latest: Evaluation | undefined;
      let isLate = false;
      const takeLatest = (): void => {
        if (!latest) return;
        finish(latest);
        this.#engine.stop();
      };
      const cancelAlarm = this.#clock.after(LATEST_ANSWER_MS, () => {
        isLate = true;
        takeLatest();
      });
      const keep = (progress: Evaluation): void => {
        latest = progress;
        if (isLate) takeLatest();
      };
      this.#engine
        .search({ startFen, moves, turn: position.turn, lineCount, limits }, keep)
        .then(finish, fail)
        .finally(cancelAlarm);
    });
  }
}
