import type { SearchLimits } from 'engine';
import type { Engine } from './engine.ts';
import type { Evaluation } from './evaluation.ts';
import { endScore } from './score.ts';
import { type Node, ucisOf, wayTo } from './variations.ts';

/** `off` also means that there is nothing to look at. */
export type ThinkingState = 'off' | 'working' | 'done' | 'failed';

export interface Thoughts {
  state: ThinkingState;
  evaluation: Evaluation | undefined;
}

export const LINE_COUNT = 3;
export const POSITION_LIMITS: SearchLimits = { moveTimeMs: 30_000 };

/** Thinks about the position that is on the analysis board, and remembers what it thought about the others. */
export class BoardEngine {
  readonly #engine: Engine;
  readonly #onchange: (thoughts: Thoughts) => void;
  readonly #known = new Map<Node, Thoughts>();
  #node: Node | undefined;

  constructor(engine: Engine, onchange: (thoughts: Thoughts) => void) {
    this.#engine = engine;
    this.#onchange = onchange;
  }

  /** Without a position the engine is switched off. */
  look(node: Node | undefined): void {
    if (node === this.#node) return;
    this.#node = node;
    if (node) void this.#think(node);
    else {
      this.#engine.close();
      this.#onchange({ state: 'off', evaluation: undefined });
    }
  }

  /** After the engine could not be loaded. */
  retry(): void {
    if (this.#node) void this.#think(this.#node);
  }

  close(): void {
    this.#node = undefined;
    this.#engine.close();
  }

  async #think(node: Node): Promise<void> {
    const score = endScore(node.position);
    if (score) this.#known.set(node, { state: 'done', evaluation: { depth: 0, lines: [], score } });
    const known = this.#known.get(node);
    if (known?.state === 'done') {
      this.#engine.stop();
      return this.#onchange(known);
    }
    this.#keep(node, 'working', known?.evaluation);
    const way = wayTo(node);
    try {
      const evaluation = await this.#engine.search(
        {
          startFen: way[0]?.position.toFen() ?? '',
          moves: ucisOf(way),
          turn: node.position.turn,
          lineCount: LINE_COUNT,
          limits: POSITION_LIMITS,
        },
        progress => this.#keepDeeper(node, progress),
      );
      if (evaluation) this.#keep(node, 'done', this.#known.get(node)?.evaluation);
    } catch {
      this.#keep(node, 'failed', undefined);
    }
  }

  /** A search that begins anew must not replace what an earlier, deeper one has found. */
  #keepDeeper(node: Node, evaluation: Evaluation): void {
    const before = this.#known.get(node)?.evaluation;
    if (!before || evaluation.depth >= before.depth) this.#keep(node, 'working', evaluation);
  }

  #keep(node: Node, state: ThinkingState, evaluation: Evaluation | undefined): void {
    const thoughts = { state, evaluation };
    this.#known.set(node, thoughts);
    if (node === this.#node) this.#onchange(thoughts);
  }
}
