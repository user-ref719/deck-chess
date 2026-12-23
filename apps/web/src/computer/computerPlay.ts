import { type Color, colorOf, makeUci, nextWhite, type NormalMove, otherPlayer, type Outcome, playerOf, type SeriesLength } from 'rules';
import { OfflinePlay, type OfflineProgress, type OfflineView } from '../offlinePlay.ts';
import { offlineCues } from '../offlineSounds.ts';
import type { Sounds } from '../soundCues.ts';
import type { ComputerOpponent } from './computerOpponent.ts';
import { chooseComputerSetup, COMPUTER } from './computerSetups.ts';
import type { Level } from './levels.ts';
import type { MoveChoice } from './moveChoice.ts';

export const PLAYER = otherPlayer(COMPUTER);

export interface ComputerMatchOptions {
  level: Level;
  seriesLength: SeriesLength | null;
  playerName: string;
}

/** What the browser keeps, so that the match can go on after a reload. The computer's next setup is not in it. */
export interface SavedMatch extends ComputerMatchOptions, OfflineProgress {
  color: Color | undefined;
}

export interface ComputerView extends OfflineView {
  /** The player's colour in the coming game; undefined if it is to be drawn. */
  color: Color | undefined;
  canTakeBack: boolean;
  /** The computer cannot move, because the engine could not be loaded. */
  hasEngineFailed: boolean;
}

export interface ComputerSurroundings {
  opponent: ComputerOpponent;
  sounds: Sounds;
  onchange: (view: ComputerView) => void;
  /** Chooses the computer's setup. It must not be given anything about what the player is building. */
  chooseSetup?: typeof chooseComputerSetup;
  random?: () => number;
}

/** Free play or a series of one person against the computer (Section 8.3 of DESIGN.md). */
export class ComputerPlay extends OfflinePlay {
  readonly #options: ComputerMatchOptions;
  readonly #surroundings: ComputerSurroundings;
  readonly #random: () => number;
  /** Chosen before the player begins to build, and a secret until the reveal. */
  #computerSetup = '';
  #color: Color | undefined;
  /** Stands for the move that the computer is thinking about; another object means another question. */
  #thinking: object | undefined;
  #hasEngineFailed = false;

  /** Goes on with a saved match if there is one; fails if the rules do not allow it. */
  constructor(options: ComputerMatchOptions, surroundings: ComputerSurroundings, saved?: SavedMatch) {
    super(options.seriesLength, [options.playerName, `Computer (level ${options.level})`]);
    this.#options = options;
    this.#surroundings = surroundings;
    this.#random = surroundings.random ?? Math.random;
    if (saved) this.resume(saved);
    if (!this.view.game) this.#prepareGame();
    if (saved && this.seriesLength === null) this.#color = saved.color;
    void this.#think();
  }

  override get view(): ComputerView {
    return {
      ...super.view,
      color: this.#color,
      canTakeBack: this.#movesAfterTakingBack() !== undefined,
      hasEngineFailed: this.#hasEngineFailed,
    };
  }

  get saved(): SavedMatch {
    const { level, seriesLength, playerName } = this.#options;
    return { level, seriesLength, playerName, color: this.#color, ...this.progress };
  }

  /** Only in free play. Undefined means that the colour is drawn. */
  chooseColor(color: Color | undefined): void {
    if (this.seriesLength !== null) throw new Error('In a series the colours alternate');
    this.#change(() => (this.#color = color));
  }

  submitSetup(code: string): void {
    this.requireKingRule(PLAYER, code);
    const color = this.#color ?? (this.#random() < 0.5 ? 'white' : 'black');
    this.#change(() => this.revealGame([code, this.#computerSetup], color === 'white' ? PLAYER : COMPUTER));
  }

  override play(move: NormalMove): void {
    this.#change(() => super.play(move));
  }

  override claimDraw(nextMove?: NormalMove): void {
    this.#change(() => super.claimDraw(nextMove));
  }

  resign(): void {
    const { game } = this.view;
    if (!game) return;
    const outcome: Outcome = { reason: 'resignation', winner: colorOf(COMPUTER, game.white) };
    this.#change(() => this.finishGame(outcome));
  }

  /** Back to the position before the player's last move. */
  takeBack(): void {
    const moveCount = this.#movesAfterTakingBack();
    if (moveCount !== undefined) this.#change(() => this.goBackTo(moveCount));
  }

  override startNextGame(): void {
    this.#change(() => {
      super.startNextGame();
      this.#prepareGame();
    });
  }

  leave(): void {
    this.#change(() => this.leaveSeries(PLAYER));
  }

  /** After the engine could not be loaded. */
  retry(): void {
    this.#change(() => {});
  }

  close(): void {
    this.#thinking = undefined;
    this.#surroundings.opponent.close();
  }

  #prepareGame(): void {
    const { games } = this.view;
    const { chooseSetup = chooseComputerSetup, opponent } = this.#surroundings;
    const { level, seriesLength } = this.#options;
    this.#computerSetup = chooseSetup({ level, seriesLength, games }, this.#random);
    const white = nextWhite(games);
    this.#color = white === undefined ? undefined : colorOf(PLAYER, white);
    opponent.prepare();
  }

  #isComputersTurn(): boolean {
    const { game } = this.view;
    return game !== undefined && !game.outcome && playerOf(game.snapshot.position.turn, game.white) === COMPUTER;
  }

  #movesAfterTakingBack(): number | undefined {
    const { game } = super.view;
    if (!game || game.outcome) return undefined;
    const { sans, position } = game.snapshot;
    const moveCount = sans.length - (playerOf(position.turn, game.white) === PLAYER ? 2 : 1);
    return moveCount < 0 ? undefined : moveCount;
  }

  #change(action: () => void): void {
    const before = this.view;
    this.#hasEngineFailed = false;
    action();
    const after = this.view;
    const isSamePosition = before.game?.snapshot === after.game?.snapshot;
    if (this.#thinking && (!isSamePosition || after.game?.outcome)) this.#interrupt();
    this.#surroundings.sounds.play(offlineCues(before, after, PLAYER));
    this.#surroundings.onchange(after);
    void this.#think();
  }

  #interrupt(): void {
    this.#thinking = undefined;
    this.#surroundings.opponent.stop();
  }

  async #think(): Promise<void> {
    const { snapshot } = this.view.game ?? {};
    if (!snapshot || !this.#isComputersTurn() || this.#thinking || this.#hasEngineFailed) return;
    const thinking = (this.#thinking = {});
    const startFen = snapshot.moments[0]?.position.toFen() ?? '';
    const question = { startFen, moves: this.progress.game?.moves ?? [], position: snapshot.position };
    const answer = await this.#surroundings.opponent.answer(question, this.#options.level).catch(() => 'failed' as const);
    if (this.#thinking !== thinking) return;
    this.#thinking = undefined;
    if (answer === 'failed') this.#change(() => (this.#hasEngineFailed = true));
    else if (answer) this.#carryOut(answer);
  }

  #carryOut({ move, isBetter }: MoveChoice): void {
    const claim = this.view.game?.snapshot.claim;
    const canClaimWithMove = claim?.moves.some(other => makeUci(other) === makeUci(move));
    if (isBetter === false && claim?.forPosition) this.claimDraw();
    else if (isBetter === false && canClaimWithMove) this.claimDraw(move);
    else this.play(move);
  }
}
