import { Engine, type EngineOrder, type EngineReport, type EngineWorker } from '../../src/analysis/engine.ts';
import { LiveGames } from '../../src/analysis/liveGames.ts';
import { FakeNetwork } from '../online/fakeNetwork.ts';

/** A worker whose answers the test gives itself. */
export class FakeWorker implements EngineWorker {
  readonly orders: EngineOrder[] = [];
  readonly #report: (report: EngineReport) => void;
  hasEnded = false;

  constructor(report: (report: EngineReport) => void) {
    this.#report = report;
  }

  send(order: EngineOrder): void {
    if (this.hasEnded) throw new Error('The worker has ended');
    this.orders.push(order);
  }

  end(): void {
    this.hasEnded = true;
  }

  report(report: EngineReport): void {
    this.#report(report);
  }

  /** Answers the running search from the point of view of the player to move. */
  async answer(cp: number, move = 'a1a2'): Promise<void> {
    this.report({ type: 'output', text: `info depth 9 multipv 1 score cp ${cp} pv ${move}` });
    this.report({ type: 'done' });
    await settle();
  }

  /** The moves that lead to the positions which have been searched, as one string each. */
  searches(): string[] {
    return this.orders.filter(order => order.type === 'search').map(({ moves }) => moves.join(' '));
  }
}

export const settle = async (): Promise<void> => {
  for (let count = 0; count < 10; count += 1) await Promise.resolve();
};

export const fakeEngine = () => {
  const workers: FakeWorker[] = [];
  const network = new FakeNetwork();
  const liveGames = new LiveGames(undefined, network);
  const engine = new Engine(report => {
    const worker = new FakeWorker(report);
    workers.push(worker);
    return worker;
  }, liveGames);
  const worker = (): FakeWorker => {
    const last = workers.at(-1);
    if (!last) throw new Error('The engine has not been started');
    return last;
  };
  return { engine, liveGames, network, workers, worker };
};
