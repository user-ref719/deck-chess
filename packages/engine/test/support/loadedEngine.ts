import { readFile } from 'node:fs/promises';
import { FairyStockfish } from '../../src/index.ts';

/** The compiled engine that the site uses as well, read from the disk instead of the network. */
export const loadEngine = async (): Promise<FairyStockfish> => {
  const wasmBinary = await readFile(new URL('../../built/fairy-stockfish.wasm', import.meta.url));
  return FairyStockfish.load({ hashMb: 16, wasmBinary });
};
