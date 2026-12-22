import { type Color, makeUci, type NormalMove, parseUciMove, Position } from 'rules';
import type { Clocks, GameProgress, GameResult, GameStart } from 'server/protocol';
import { GameRecord, type GameSnapshot } from '../gameRecord.ts';

/** Everything the screen shows about an online game at one moment. */
export interface OnlineGameView {
  you: Color;
  names: Record<Color, string>;
  /** Stays the same object until a move is made, so that the board is not redrawn in between. */
  snapshot: GameSnapshot;
  clocks: Clocks;
  /** When `clocks` arrived; they have been running since. */
  clocksReadAt: number;
  drawOfferedBy: Color | null;
  result: GameResult | undefined;
}

/**
 * The server's game as this page knows it. The player's own move is shown at once and stays
 * `pending` until the server has confirmed it; the server's word always wins.
 */
export class OnlineGame {
  readonly #start: GameStart;
  #confirmed: string[] = [];
  #pending: string | undefined;
  #record: GameRecord;
  #view: OnlineGameView;

  constructor(start: GameStart, now: number) {
    this.#start = start;
    this.#record = this.#replay([]);
    this.#view = {
      you: start.you,
      names: start.names,
      snapshot: this.#record.snapshot(),
      clocks: start.clocks,
      clocksReadAt: now,
      drawOfferedBy: null,
      result: undefined,
    };
  }

  get view(): OnlineGameView {
    return this.#view;
  }

  /** Shows the player's move and returns it in the form the server expects. */
  play(move: NormalMove): string {
    this.#record.play(move);
    this.#pending = makeUci(move);
    this.#update({ snapshot: this.#record.snapshot() });
    return this.#pending;
  }

  /** Returns whether the move is news, and not the player's own one that is on the board already. */
  confirmMove(uci: string, progress: GameProgress, now: number): boolean {
    this.#confirmed.push(uci);
    const isNews = this.#pending !== uci;
    if (isNews) this.#showConfirmed();
    else this.#pending = undefined;
    this.#showProgress(progress, now);
    return isNews;
  }

  rejectMove(): void {
    if (this.#pending) this.#showConfirmed();
  }

  /** Whether this is the game that the server describes after a reconnection, and not an earlier one. */
  isStillRunning({ startFen, you }: GameStart): boolean {
    return !this.#view.result && startFen === this.#start.startFen && you === this.#start.you;
  }

  /** Catches up with the server after a reconnection. Returns a move that got lost on the way. */
  resume(moves: readonly string[], progress: GameProgress, now: number): string | undefined {
    const lost = moves.length === this.#confirmed.length ? this.#pending : undefined;
    if (!lost) {
      this.#confirmed = [...moves];
      this.#showConfirmed();
    }
    this.#showProgress(progress, now);
    return lost;
  }

  offerDraw(by: Color): void {
    this.#update({ drawOfferedBy: by });
  }

  finish(result: GameResult, now: number): void {
    this.rejectMove();
    this.#update({ result, clocks: result.clocks, clocksReadAt: now, drawOfferedBy: null });
  }

  #replay(moves: readonly string[]): GameRecord {
    const { white, black } = this.#start.setups;
    const record = new GameRecord(Position.fromSetups(white, black));
    for (const uci of moves) {
      const move = parseUciMove(uci);
      if (!move) throw new Error(`Not a move: ${uci}`);
      record.play(move);
    }
    return record;
  }

  #showConfirmed(): void {
    this.#pending = undefined;
    this.#record = this.#replay(this.#confirmed);
    this.#update({ snapshot: this.#record.snapshot() });
  }

  #showProgress({ clocks, drawOfferedBy }: GameProgress, now: number): void {
    this.#update({ clocks, clocksReadAt: now, drawOfferedBy });
  }

  #update(changes: Partial<OnlineGameView>): void {
    this.#view = { ...this.#view, ...changes };
  }
}
