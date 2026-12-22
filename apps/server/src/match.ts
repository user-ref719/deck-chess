import { type Color, Game, type GameEnd, makeUci, type NormalMove, parseUciMove, Position } from 'rules';
import { ChessClock } from './chessClock.ts';
import type { GameProgress, TimeControl } from './protocol.ts';
import { Rejection } from './rejection.ts';

export type MatchEnd =
  | GameEnd
  | { reason: 'resignation' | 'abandonment'; winner: Color }
  | { reason: 'timeout'; winner: Color | undefined }
  | { reason: 'agreement'; winner: undefined };

export const opponentOf = (color: Color): Color => (color === 'white' ? 'black' : 'white');

/**
 * One game from the reveal to its end: the rules, the clock and the draw offers. Every action first
 * checks the clock, so nothing can be done after a flag has fallen, however late the timer is.
 */
export class Match {
  readonly setups: Readonly<Record<Color, string>>;
  readonly timeControl: TimeControl;
  readonly startFen: string;
  readonly clock: ChessClock;
  readonly #game: Game;
  readonly #moves: string[] = [];
  readonly #sans: string[] = [];
  #drawOfferedBy: Color | undefined;
  #end: MatchEnd | undefined;

  constructor(setups: Record<Color, string>, timeControl: TimeControl, clockStartsAt: number) {
    const start = Position.fromSetups(setups.white, setups.black);
    this.setups = setups;
    this.timeControl = timeControl;
    this.startFen = start.toFen();
    this.clock = new ChessClock(timeControl, clockStartsAt);
    this.#game = new Game(start);
  }

  get end(): MatchEnd | undefined {
    return this.#end;
  }

  get moves(): readonly string[] {
    return this.#moves;
  }

  get sans(): readonly string[] {
    return this.#sans;
  }

  progress(now: number): GameProgress {
    return {
      fen: this.#game.position.toFen(),
      clocks: this.clock.reading(now),
      drawOfferedBy: this.#drawOfferedBy ?? null,
    };
  }

  /** Ends the game if a player has run out of time (Section 2.4 of DESIGN.md). */
  checkFlag(now: number): void {
    const flagged = this.#end ? undefined : this.clock.flagged(now);
    if (!flagged) return;
    const opponent = opponentOf(flagged);
    const winner = this.#game.position.hasMatingMaterial(opponent) ? opponent : undefined;
    this.#finish({ reason: 'timeout', winner }, now);
  }

  play(player: Color, uci: string, now: number): { uci: string; san: string } {
    this.#requireRunning(now);
    if (now < this.clock.startsAt) throw new Rejection('clockNotStarted');
    this.#requireTurn(player);
    const move = this.#legalMove(uci);
    const played = { uci: makeUci(move), san: this.#game.position.toSan(move) };
    this.#game.play(move);
    this.clock.press(now);
    this.#moves.push(played.uci);
    this.#sans.push(played.san);
    if (this.#drawOfferedBy !== player) this.#drawOfferedBy = undefined;
    this.#finishIfGameOver(now);
    return played;
  }

  /** Returns whether a new offer was made; offering back to an opponent who has offered accepts instead. */
  offerDraw(player: Color, now: number): boolean {
    this.#requireRunning(now);
    if (this.#drawOfferedBy === player) throw new Rejection('drawAlreadyOffered');
    if (this.#drawOfferedBy) {
      this.acceptDraw(player, now);
      return false;
    }
    this.#drawOfferedBy = player;
    return true;
  }

  acceptDraw(player: Color, now: number): void {
    this.#requireRunning(now);
    if (this.#drawOfferedBy !== opponentOf(player)) throw new Rejection('noDrawOffer');
    this.#finish({ reason: 'agreement', winner: undefined }, now);
  }

  claimDraw(player: Color, nextUci: string | undefined, now: number): void {
    this.#requireRunning(now);
    this.#requireTurn(player);
    const nextMove = nextUci === undefined ? undefined : this.#legalMove(nextUci);
    if (!this.#game.claimableDraw(player, nextMove)) throw new Rejection('noDrawToClaim');
    this.#game.claimDraw(player, nextMove);
    this.#finishIfGameOver(now);
  }

  resign(player: Color, now: number): void {
    this.#requireRunning(now);
    this.#finish({ reason: 'resignation', winner: opponentOf(player) }, now);
  }

  claimAbandonedWin(player: Color, isOpponentAway: boolean, now: number): void {
    this.#requireRunning(now);
    if (!isOpponentAway) throw new Rejection('opponentNotAway');
    this.#finish({ reason: 'abandonment', winner: player }, now);
  }

  #requireRunning(now: number): void {
    this.checkFlag(now);
    if (this.#end) throw new Rejection('gameNotRunning');
  }

  #requireTurn(player: Color): void {
    if (this.#game.position.turn !== player) throw new Rejection('notYourTurn');
  }

  #legalMove(uci: string): NormalMove {
    const move = parseUciMove(uci);
    if (!move || !this.#game.position.isLegal(move)) throw new Rejection('illegalMove');
    return move;
  }

  #finishIfGameOver(now: number): void {
    const end = this.#game.end();
    if (end) this.#finish(end, now);
  }

  #finish(end: MatchEnd, now: number): void {
    this.#end = end;
    this.clock.stop(now);
  }
}
