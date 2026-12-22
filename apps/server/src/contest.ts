import {
  barredKingFiles,
  type Color,
  colorOf,
  kingFile,
  nextWhite,
  type PlayerNumber,
  randomSetupCode,
  type SeriesEnd,
  seriesEnd,
  type SeriesLength,
  setupAtTimeout,
} from 'rules';
import type { HistoryEntry } from './protocol.ts';
import { Rejection } from './rejection.ts';

/** What the players of a room have played so far, in free play or in a series, and what follows for the next game. */
export class Contest {
  readonly seriesLength: SeriesLength | null;
  #games: HistoryEntry[] = [];
  #leftBy: PlayerNumber | undefined;

  constructor(seriesLength: SeriesLength | null) {
    this.seriesLength = seriesLength;
  }

  get games(): HistoryEntry[] {
    return [...this.#games];
  }

  get end(): SeriesEnd | undefined {
    return seriesEnd(this.#games, this.seriesLength, this.#leftBy);
  }

  get isSeriesRunning(): boolean {
    return this.seriesLength !== null && !this.end;
  }

  /** Undefined before the first game, whose colours are still to be drawn. */
  nextColor(player: PlayerNumber): Color | undefined {
    const white = nextWhite(this.#games);
    return white === undefined ? undefined : colorOf(player, white);
  }

  requireKingRule(player: PlayerNumber, setup: string): void {
    if (this.#barredKingFiles(player).includes(kingFile(setup))) throw new Rejection('kingFileUsed');
  }

  setupAtTimeout(player: PlayerNumber, defaultSetup: string | undefined): string {
    const setup = setupAtTimeout(this.#games, this.seriesLength, player, defaultSetup);
    return setup?.code ?? randomSetupCode(Math.random, this.#barredKingFiles(player));
  }

  record(game: HistoryEntry): void {
    this.#games.push(game);
  }

  leave(player: PlayerNumber): void {
    this.#leftBy = player;
  }

  /** Makes room for a new series. Free play never ends, so it keeps its games. */
  restart(): void {
    this.#games = [];
    this.#leftBy = undefined;
  }

  #barredKingFiles(player: PlayerNumber): number[] {
    return barredKingFiles(this.#games, this.seriesLength, player);
  }
}
