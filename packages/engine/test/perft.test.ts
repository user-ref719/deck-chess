import { equal, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { CLASSICAL_SETUP, fenFromSetups, Position } from 'rules';
import type { FairyStockfish } from '../src/index.ts';
import { loadEngine } from './support/loadedEngine.ts';

const START = Position.fromFen(fenFromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP)).toFen();

const countAt = async (engine: FairyStockfish, fen: string, depth: number): Promise<number> => {
  engine.setPosition(fen);
  return [...(await engine.perft(depth)).values()].reduce((sum, count) => sum + count, 0);
};

test('perft of the classical setup', async () => {
  const engine = await loadEngine();
  equal(await countAt(engine, START, 1), 20);
  equal(await countAt(engine, START, 5), 4_865_609);
});

test('perft of a known position with castling for both sides ("Kiwipete")', async () => {
  const engine = await loadEngine();
  const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w HAha - 0 1';
  equal(await countAt(engine, fen, 4), 4_085_603);
});

test('an illegal move is reported', async () => {
  const engine = await loadEngine();
  throws(() => engine.setPosition(START, ['e2e4', 'e2e4']), /Illegal move e2e4/);
});
