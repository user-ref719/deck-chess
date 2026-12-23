import type { SearchLimits } from 'engine';
import { type Color } from 'rules';
import { type Evaluation, withOutput } from './evaluation.ts';
import type { FairPlay } from './liveGames.ts';

export interface SearchRequest {
  /** The position is described by the start of the game and the moves since, so that repetitions count. */
  startFen: string;
  moves: readonly string[];
  /** Who is to move in the position after `moves`. */
  turn: Color;
  lineCount: number;
  limits: SearchLimits;
}

/** What the page tells the worker in which the engine runs. */
export type EngineOrder =
  | ({ type: 'search' } & Omit<SearchRequest, 'turn'>)
  | { type: 'stop' };

export type EngineReport =
  | { type: 'output'; text: string }
  | { type: 'done' }
  | { type: 'failed'; message: string };

export interface EngineWorker {
  send(order: EngineOrder): void;
  /** Ends the worker at once, whatever it is doing. */
  end(): void;
}

export type OpenEngineWorker = (report: (report: EngineReport) => void) => EngineWorker;

interface Job {
  request: SearchRequest;
  onprogress: (evaluation: Evaluation) => void;
  finish: (evaluation: Evaluation | undefined) => void;
  fail: (error: Error) => void;
  evaluation: Evaluation | undefined;
}

/**
 * The page's side of the chess engine. It is loaded with the first search, and looks at one position at a
 * time. While an online game is running in this browser there is no engine at all.
 */
export class Engine {
  readonly #openWorker: OpenEngineWorker;
  readonly #fairPlay: FairPlay;
  #worker: EngineWorker | undefined;
  /** The search that the worker is busy with; its job is gone if nobody waits for the result any more. */
  #running: { job: Job | undefined } | undefined;
  #waiting: Job | undefined;

  constructor(openWorker: OpenEngineWorker, fairPlay: FairPlay) {
    this.#openWorker = openWorker;
    this.#fairPlay = fairPlay;
    fairPlay.subscribe(() => {
      if (fairPlay.isGameRunning) this.close();
    });
  }

  /**
   * Ends every earlier search. The result is undefined if this one was ended before it was done, or if an
   * online game is running. It fails if the engine cannot be loaded.
   */
  search(request: SearchRequest, onprogress: Job['onprogress'] = () => {}): Promise<Evaluation | undefined> {
    this.stop();
    if (this.#fairPlay.isGameRunning) return Promise.resolve(undefined);
    return new Promise((finish, fail) => {
      this.#waiting = { request, onprogress, finish, fail, evaluation: undefined };
      this.#startWaiting();
    });
  }

  stop(): void {
    this.#waiting?.finish(undefined);
    this.#waiting = undefined;
    if (!this.#running?.job) return;
    this.#running.job.finish(undefined);
    this.#running.job = undefined;
    this.#worker?.send({ type: 'stop' });
  }

  /** Stops and gives the engine's memory back. The next search loads it again. */
  close(): void {
    this.stop();
    this.#worker?.end();
    this.#worker = undefined;
    this.#running = undefined;
  }

  #startWaiting(): void {
    const job = this.#waiting;
    if (!job || this.#running) return;
    this.#waiting = undefined;
    this.#running = { job };
    try {
      this.#worker ??= this.#open();
      const { startFen, moves, lineCount, limits } = job.request;
      this.#worker.send({ type: 'search', startFen, moves, lineCount, limits });
    } catch (error) {
      this.#fail(String(error));
    }
  }

  #open(): EngineWorker {
    const worker: EngineWorker = this.#openWorker(report => {
      // Whatever a worker says after its end is of no interest.
      if (worker === this.#worker) this.#receive(report);
    });
    return worker;
  }

  #receive(report: EngineReport): void {
    if (report.type === 'failed') return this.#fail(report.message);
    const job = this.#running?.job;
    if (report.type === 'done') {
      this.#running = undefined;
      job?.finish(job.evaluation);
      return this.#startWaiting();
    }
    if (!job) return;
    const evaluation = withOutput(job.evaluation, report.text, job.request.turn);
    if (!evaluation || evaluation === job.evaluation) return;
    job.evaluation = evaluation;
    job.onprogress(evaluation);
  }

  #fail(message: string): void {
    const jobs = [this.#running?.job, this.#waiting];
    this.#running = undefined;
    this.#waiting = undefined;
    this.close();
    for (const job of jobs) job?.fail(new Error(message));
  }
}
