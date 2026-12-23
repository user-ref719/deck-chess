import { FairyStockfish } from 'engine';
import type { EngineOrder, EngineReport } from './engine.ts';

/** Runs in a thread of its own, so that the page stays quick while the engine is thinking. */

const HASH_MB = 32;

const report = (message: EngineReport): void => postMessage(message);

const loading = FairyStockfish.load({ hashMb: HASH_MB });
let engine: FairyStockfish | undefined;
/** Whether the search is to end that has been ordered last, even if the engine has not been loaded yet. */
let isStopped = false;

const search = async ({ startFen, moves, lineCount, limits }: Extract<EngineOrder, { type: 'search' }>): Promise<void> => {
  isStopped = false;
  engine = await loading;
  if (!isStopped) {
    engine.setPosition(startFen, moves);
    await engine.search(lineCount, limits, text => report({ type: 'output', text }));
  }
  report({ type: 'done' });
};

addEventListener('message', ({ data }: MessageEvent<EngineOrder>) => {
  if (data.type === 'stop') {
    isStopped = true;
    engine?.stop();
  } else {
    search(data).catch(error => report({ type: 'failed', message: String(error) }));
  }
});
