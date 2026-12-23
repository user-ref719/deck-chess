/** The part of Emscripten's module that `src/index.ts` uses. Written by hand; build.sh does not touch it. */
export interface FairyStockfishModule {
  ccall(
    name: string,
    returnType: 'number' | null,
    argumentTypes: readonly ('number' | 'string')[],
    values: readonly (number | string)[],
    options?: { async: boolean },
  ): unknown;
}

export interface FairyStockfishSettings {
  /** Receives every line that the engine prints. */
  print(line: string): void;
  printErr(line: string): void;
  /** Where the page finds the file with the given name. */
  locateFile?(name: string): string;
  /** Replaces the download of that file. */
  instantiateWasm?(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance) => void): void;
}

export default function createFairyStockfish(settings: FairyStockfishSettings): Promise<FairyStockfishModule>;
