import { makeUci, type NormalMove, type Position } from 'rules';
import { shownSquares } from '../boardMoves.ts';
import type { Moment } from '../gameRecord.ts';

/** A position on the analysis board and what has been tried from it. */
export interface Node extends Moment {
  /** Undefined at the start. */
  readonly arrival: { readonly from: Node; readonly uci: string; readonly san: string } | undefined;
  /** The main continuation comes first, then the variations. */
  next: readonly Node[];
}

export interface VariationsView {
  start: Node;
  /** The way that the buttons for browsing follow, from the start to its end. */
  line: readonly Node[];
  /** Which position of the line is on the board. */
  shown: number;
}

/** All positions from the start up to this one. */
export const wayTo = (node: Node): Node[] => {
  const way = [node];
  for (let at = node.arrival?.from; at; at = at.arrival?.from) way.unshift(at);
  return way;
};

const mainLineFrom = (node: Node): Node[] => {
  const line: Node[] = [];
  for (let at = node.next[0]; at; at = at.next[0]) line.push(at);
  return line;
};

/** All moves that have been tried on the analysis board. Nothing is ever lost when another one is tried. */
export class Variations {
  readonly #start: Node;
  #line: Node[];
  #shown = 0;

  constructor(start: Position, moves: readonly NormalMove[] = [], shown = moves.length) {
    this.#start = { position: start, lastMove: undefined, arrival: undefined, next: [] };
    this.#line = [this.#start];
    for (const move of moves) this.play(move);
    this.goTo(shown);
  }

  get view(): VariationsView {
    return { start: this.#start, line: this.#line, shown: this.#shown };
  }

  play(move: NormalMove): void {
    const from = this.#line[this.#shown] ?? this.#start;
    const uci = makeUci(move);
    let node = from.next.find(({ arrival }) => arrival?.uci === uci);
    if (!node) {
      const { position } = from;
      const arrival = { from, uci, san: position.toSan(move) };
      node = { position: position.play(move), lastMove: shownSquares(position, move), arrival, next: [] };
      from.next = [...from.next, node];
    }
    this.show(node);
  }

  /** The line only changes if the position is not on it. */
  show(node: Node): void {
    const place = this.#line.findIndex(known => known === node);
    if (place < 0) {
      const way = wayTo(node);
      this.#line = [...way, ...mainLineFrom(node)];
      this.#shown = way.length - 1;
    } else this.#shown = place;
  }

  /** Goes along the line; 0 is its start. */
  goTo(moveCount: number): void {
    this.#shown = Math.min(Math.max(0, moveCount), this.#line.length - 1);
  }
}

export const sansOf = (line: readonly Node[]): string[] => line.flatMap(({ arrival }) => arrival?.san ?? []);
export const ucisOf = (line: readonly Node[]): string[] => line.flatMap(({ arrival }) => arrival?.uci ?? []);

/** "12." before White's move; "12…" before Black's, which is only written where a line begins. */
export const moveNumber = (before: Position): string => `${before.fullmoves}${before.turn === 'white' ? '.' : '…'}`;

export type MoveListPart = { kind: 'move'; node: Node; number: string; san: string } | { kind: 'open' } | { kind: 'close' };

/** The move list with the variations in brackets, each one after the move that it replaces. */
export const moveListParts = (start: Node): MoveListPart[] => {
  const parts: MoveListPart[] = [];
  const addMove = (node: Node, isFirst: boolean): void => {
    if (!node.arrival) return;
    const { from, san } = node.arrival;
    const number = isFirst || from.position.turn === 'white' ? moveNumber(from.position) : '';
    parts.push({ kind: 'move', node, number, san });
  };
  const addLineAfter = (first: Node, isFirst: boolean): void => {
    let needsNumber = isFirst;
    for (let node: Node | undefined = first; node; node = node.next[0]) {
      const [main, ...variations] = node.next;
      if (!main) return;
      addMove(main, needsNumber);
      for (const variation of variations) {
        parts.push({ kind: 'open' });
        addMove(variation, true);
        addLineAfter(variation, false);
        parts.push({ kind: 'close' });
      }
      needsNumber = variations.length > 0;
    }
  };
  addLineAfter(start, true);
  return parts;
};
