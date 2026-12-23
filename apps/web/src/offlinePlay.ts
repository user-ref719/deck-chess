import {
  barredKingFiles,
  colorOf,
  gamePgn,
  type NormalMove,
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
import { GameRecord, type GameSnapshot } from './gameRecord.ts';
import type { PlayerNames } from './seriesText.ts';
import { isKingOn } from './setupDraft.ts';

export interface OfflineGame {
  /** Stays the same object until a move is made, so that the board is not redrawn in between. */
  snapshot: GameSnapshot;
  setups: readonly [string, string];
  white: PlayerNumber;
  /** Undefined while the game is running. */
  outcome: Outcome | undefined;
  /** When the setups were revealed; undefined for a game that this page did not begin. */
  revealedAt: number | undefined;
}

/** Everything the screen shows; a new object after every change. */
export interface OfflineView {
  /** The finished games of the series or of free play. */
  games: readonly HistoryEntry[];
  gameNumber: number;
  /** Undefined during the setup phase. */
  game: OfflineGame | undefined;
  seriesEnd: SeriesEnd | undefined;
}

/** What is needed to go on with a match later. */
export interface OfflineProgress {
  games: readonly HistoryEntry[];
  leftBy: PlayerNumber | undefined;
  /** The game on the board, with its moves in UCI notation. */
  game: (Pick<OfflineGame, 'setups' | 'white' | 'outcome'> & { moves: readonly string[] }) | undefined;
}

/** Free play or a series that is played in this browser alone, without the server. */
export class OfflinePlay {
  readonly seriesLength: SeriesLength | null;
  readonly names: PlayerNames;
  #games: HistoryEntry[] = [];
  #record: GameRecord | undefined;
  #game: OfflineGame | undefined;
  #leftBy: PlayerNumber | undefined;

  constructor(seriesLength: SeriesLength | null, names: PlayerNames) {
    this.seriesLength = seriesLength;
    this.names = names;
  }

  get view(): OfflineView {
    const isPlayed = this.#game?.outcome !== undefined || (this.#leftBy !== undefined && this.#games.length > 0);
    return {
      games: [...this.#games],
      gameNumber: this.#games.length + (isPlayed ? 0 : 1),
      game: this.#game,
      seriesEnd: seriesEnd(this.#games, this.seriesLength, this.#leftBy),
    };
  }

  get progress(): OfflineProgress {
    const game = this.#game && {
      setups: this.#game.setups,
      white: this.#game.white,
      outcome: this.#game.outcome,
      moves: this.#record?.ucis ?? [],
    };
    return { games: [...this.#games], leftBy: this.#leftBy, game };
  }

  /** Ends the game if the rules say so after this move. */
  play(move: NormalMove): void {
    this.#act(record => record.play(move));
  }

  claimDraw(nextMove?: NormalMove): void {
    this.#act(record => record.claimDraw(nextMove));
  }

  finishGame(outcome: Outcome): void {
    const { setups, white, snapshot } = this.#runningGame();
    this.#game = { setups, white, snapshot, outcome, revealedAt: undefined };
    const pgn = gamePgn({
      names: { white: this.names[white], black: this.names[otherPlayer(white)] },
      startFen: Position.fromSetups(setups[white], setups[otherPlayer(white)]).toFen(),
      sans: snapshot.sans,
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
    this.#record = undefined;
  }

  /** Loses the whole series and with it a running game. */
  leaveSeries(player: PlayerNumber): void {
    if (this.#game && !this.#game.outcome) {
      this.finishGame({ reason: 'resignation', winner: colorOf(otherPlayer(player), this.#game.white) });
    }
    this.#leftBy = player;
  }

  protected requireKingRule(player: PlayerNumber, code: string): void {
    if (isKingOn(code, barredKingFiles(this.#games, this.seriesLength, player))) {
      throw new Error('The king rule forbids this setup');
    }
  }

  protected startGame(setups: readonly [string, string], white: PlayerNumber, moves: readonly string[] = []): void {
    const start = Position.fromSetups(setups[white], setups[otherPlayer(white)]);
    this.#record = GameRecord.replay(start, moves);
    this.#game = { setups, white, snapshot: this.#record.snapshot(), outcome: undefined, revealedAt: undefined };
  }

  /** Starts a game whose setups nobody has seen together yet. */
  protected revealGame(setups: readonly [string, string], white: PlayerNumber): void {
    this.startGame(setups, white);
    this.#game = { ...this.#runningGame(), revealedAt: Date.now() };
  }

  /** Only the first `moveCount` moves of the running game remain. */
  protected goBackTo(moveCount: number): void {
    const { setups, white } = this.#runningGame();
    this.startGame(setups, white, this.#record?.ucis.slice(0, moveCount));
  }

  /** Fails if this is not a match that the rules allow. */
  protected resume({ games, leftBy, game }: OfflineProgress): void {
    this.#games = [...games];
    this.#leftBy = leftBy;
    if (!game) return;
    this.startGame(game.setups, game.white, game.moves);
    this.#game = { ...this.#runningGame(), outcome: game.outcome };
  }

  #runningGame(): OfflineGame {
    if (!this.#game || this.#game.outcome) throw new Error('No game is running');
    return this.#game;
  }

  #act(action: (record: GameRecord) => void): void {
    const game = this.#runningGame();
    if (!this.#record) return;
    action(this.#record);
    const snapshot = this.#record.snapshot();
    this.#game = { ...game, snapshot };
    if (snapshot.end) this.finishGame(snapshot.end);
  }
}
