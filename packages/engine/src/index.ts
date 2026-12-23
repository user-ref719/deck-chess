import createFairyStockfish, { type FairyStockfishModule } from '../built/fairy-stockfish.js';

/** When a search ends by itself. Limits that are left out do not count; without any it goes on until `stop`. */
export interface SearchLimits {
  depth?: number;
  nodes?: number;
  moveTimeMs?: number;
}

export interface EngineSettings {
  /** The memory in which the engine remembers what it has already looked at. */
  hashMb: number;
  /** Only needed outside of a browser, where the file cannot be downloaded. */
  wasmBinary?: Uint8Array<ArrayBuffer>;
}

const WASM_URL = new URL('../built/fairy-stockfish.wasm', import.meta.url);

/**
 * Fairy-Stockfish with the rules of Deck Chess (Section 5.3 of DESIGN.md). It works in the thread that
 * calls it, so a page should only use it in a worker.
 */
export class FairyStockfish {
  readonly #module: FairyStockfishModule;
  readonly #output: { print: (line: string) => void };

  private constructor(module: FairyStockfishModule, output: { print: (line: string) => void }) {
    this.#module = module;
    this.#output = output;
  }

  static async load({ hashMb, wasmBinary }: EngineSettings): Promise<FairyStockfish> {
    const output = { print: (_line: string): void => {} };
    const module = await createFairyStockfish({
      print: line => output.print(line),
      printErr: line => console.warn(line),
      locateFile: () => WASM_URL.href,
      ...(wasmBinary && {
        instantiateWasm: (imports, done) =>
          void WebAssembly.instantiate(wasmBinary, imports).then(({ instance }) => done(instance)),
      }),
    });
    module.ccall('engine_init', null, ['number'], [hashMb]);
    return new FairyStockfish(module, output);
  }

  /** Moves are written as in UCI. */
  setPosition(fen: string, moves: readonly string[] = []): void {
    const played = this.#module.ccall('engine_position', 'number', ['string', 'string'], [fen, moves.join(' ')]);
    if (played !== moves.length) throw new Error(`Illegal move ${moves[Number(played)]} after ${fen}`);
  }

  fen(): string {
    const lines = this.#printed(() => this.#module.ccall('engine_print_position', null, [], []));
    return lines[0]?.replace(/^fen /, '') ?? '';
  }

  /** The legal moves and how many positions each of them leads to after `depth` moves in all. */
  async perft(depth: number): Promise<Map<string, number>> {
    const lines: string[] = [];
    this.#output.print = line => lines.push(line);
    await this.#module.ccall('engine_perft', null, ['number'], [depth], { async: true });
    const counts = lines.map(line => /^(\w+): (\d+)$/.exec(line)).filter(match => match !== null);
    return new Map(counts.map(([, move = '', count]) => [move, Number(count)]));
  }

  /** Looks for the best `lineCount` moves. Every line of UCI output goes to `print`. */
  async search(lineCount: number, limits: SearchLimits, print: (line: string) => void): Promise<void> {
    const { depth = 0, nodes = 0, moveTimeMs = 0 } = limits;
    this.#output.print = print;
    const values = [lineCount, depth, nodes, moveTimeMs];
    await this.#module.ccall('engine_go', null, ['number', 'number', 'number', 'number'], values, { async: true });
  }

  /** The search that is going on ends soon and `search` returns. */
  stop(): void {
    this.#module.ccall('engine_stop', null, [], []);
  }

  #printed(action: () => void): string[] {
    const lines: string[] = [];
    this.#output.print = line => lines.push(line);
    action();
    return lines;
  }
}
