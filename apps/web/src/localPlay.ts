import {
  barredKingFiles,
  colorOf,
  gamePgn,
  nextWhite,
  otherPlayer,
  type Outcome,
  type PlayerNumber,
  playerOf,
  Position,
  type SeriesEnd,
  seriesEnd,
  type SeriesLength,
} from 'rules';
import type { HistoryEntry } from 'server/protocol';
import { GameRecord } from './gameRecord.ts';
import { LocalSetupPhase } from './localSetupPhase.ts';
import type { PlayerNames } from './seriesText.ts';
import { isKingOn } from './setupDraft.ts';
import type { SetupLibrary } from './setupLibrary.ts';

export const LOCAL_NAMES: PlayerNames = ['Player 1', 'Player 2'];

export interface LocalGame {
  record: GameRecord;
  startFen: string;
  setups: readonly [string, string];
  white: PlayerNumber;
  /** Undefined while the game is running. */
  outcome: Outcome | undefined;
}

/** Everything the screen shows; a new object after every change. */
export interface LocalView {
  games: readonly HistoryEntry[];
  gameNumber: number;
  setupPhase: LocalSetupPhase;
  /** Undefined during the setup phase. */
  game: LocalGame | undefined;
  seriesEnd: SeriesEnd | undefined;
}

const drawWhite = (): PlayerNumber => (Math.random() < 0.5 ? 0 : 1);

/** Free play or a series of two people who share this screen. */
export class LocalPlay {
  readonly seriesLength: SeriesLength | null;
  readonly #library: SetupLibrary;
  readonly #drawWhite: () => PlayerNumber;
  #games: HistoryEntry[] = [];
  #setupPhase: LocalSetupPhase;
  #game: LocalGame | undefined;
  #leftBy: PlayerNumber | undefined;

  constructor(seriesLength: SeriesLength | null, library: SetupLibrary, pickWhite: () => PlayerNumber = drawWhite) {
    this.seriesLength = seriesLength;
    this.#library = library;
    this.#drawWhite = pickWhite;
    this.#setupPhase = new LocalSetupPhase(library);
  }

  get view(): LocalView {
    const isPlayed = this.#game?.outcome !== undefined || (this.#leftBy !== undefined && this.#games.length > 0);
    return {
      games: [...this.#games],
      gameNumber: this.#games.length + (isPlayed ? 0 : 1),
      setupPhase: this.#setupPhase,
      game: this.#game && { ...this.#game },
      seriesEnd: seriesEnd(this.#games, this.seriesLength, this.#leftBy),
    };
  }

  submitSetup(code: string): void {
    if (isKingOn(code, barredKingFiles(this.#games, this.seriesLength, this.#setupPhase.builder))) {
      throw new Error('The king rule forbids this setup');
    }
    const setups = this.#setupPhase.submit(code);
    if (!setups) return;
    const white = nextWhite(this.#games) ?? this.#drawWhite();
    const start = Position.fromSetups(setups[white], setups[otherPlayer(white)]);
    this.#game = { record: new GameRecord(start), startFen: start.toFen(), setups, white, outcome: undefined };
  }

  finishGame(outcome: Outcome): void {
    const game = this.#game;
    if (!game || game.outcome) throw new Error('No game is running');
    const { setups, white, record, startFen } = game;
    this.#game = { ...game, outcome };
    const pgn = gamePgn({
      names: { white: LOCAL_NAMES[white], black: LOCAL_NAMES[otherPlayer(white)] },
      startFen,
      sans: record.snapshot().sans,
      outcome,
      gameNumber: this.#games.length + 1,
      seriesLength: this.seriesLength,
      timeControl: null,
      date: new Date(),
    });
    const winner = outcome.winner ? playerOf(outcome.winner, white) : null;
    this.#games.push({ setups, white, winner, reason: outcome.reason, pgn });
  }

  /** The next game of the series or a rematch; after a finished series the rematch is a new series. */
  startNextGame(): void {
    if (this.view.seriesEnd) this.#games = [];
    this.#leftBy = undefined;
    this.#game = undefined;
    this.#setupPhase = new LocalSetupPhase(this.#library);
  }

  /** Loses the whole series and with it a running game. */
  leaveSeries(player: PlayerNumber): void {
    if (this.#game && !this.#game.outcome) {
      this.finishGame({ reason: 'resignation', winner: colorOf(otherPlayer(player), this.#game.white) });
    }
    this.#leftBy = player;
  }
}
