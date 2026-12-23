import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { CLASSICAL_SETUP, fenFromSetups } from 'rules';
import type { FairyStockfish, SearchLimits } from '../src/index.ts';
import { loadEngine } from './support/loadedEngine.ts';

const START = fenFromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP);

const linesOf = async (engine: FairyStockfish, lineCount: number, limits: SearchLimits): Promise<string[]> => {
  const lines: string[] = [];
  await engine.search(lineCount, limits, line => lines.push(line));
  return lines;
};

test('a mate in one is found', async () => {
  const engine = await loadEngine();
  engine.setPosition('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w HAha - 4 4');
  const lines = await linesOf(engine, 1, { depth: 6 });
  equal(lines.some(line => line.includes(' score mate 1 ')), true);
  equal(lines.find(line => line.startsWith('bestmove')), 'bestmove h5f7');
});

test('several lines are ranked', async () => {
  const engine = await loadEngine();
  engine.setPosition(START, ['e2e4']);
  const last = (await linesOf(engine, 3, { nodes: 20_000 })).filter(line => line.startsWith('info')).slice(-3);
  equal(last.map(line => /multipv (\d)/.exec(line)?.[1]).join(), '1,2,3');
});

test('a search without limits can be stopped, and the next one works', async () => {
  const engine = await loadEngine();
  engine.setPosition(START);
  const search = linesOf(engine, 1, {});
  setTimeout(() => engine.stop(), 200);
  equal((await search).at(-1)?.startsWith('bestmove'), true);
  engine.setPosition(START, ['d2d4']);
  equal((await linesOf(engine, 1, { depth: 8 })).some(line => line.includes(' depth 8 ')), true);
});
