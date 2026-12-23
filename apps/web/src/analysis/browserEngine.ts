import type { EngineReport, OpenEngineWorker } from './engine.ts';

export const openEngineWorker: OpenEngineWorker = report => {
  const worker = new Worker(new URL('./engineWorker.ts', import.meta.url), { type: 'module' });
  worker.addEventListener('message', ({ data }: MessageEvent<EngineReport>) => report(data));
  worker.addEventListener('error', event => {
    event.preventDefault();
    report({ type: 'failed', message: event.message || 'The engine could not be loaded' });
  });
  return {
    send: order => worker.postMessage(order),
    end: () => worker.terminate(),
  };
};
