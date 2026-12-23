import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { loadEngine } from '../../../packages/engine/test/support/loadedEngine.ts';
import { LEVELS } from '../src/computer/levels.ts';
import { type Contestant, type MatchResult, playMatch, pointsShare } from '../test/computer/support/levelMatch.ts';

/**
 * Measures how much stronger every level is than the one below (Section 8.3 of DESIGN.md). It takes some
 * minutes and uses all processors:
 *
 *   pnpm --filter web measure-levels [number of games for each pair]
 */

const PAIRS: readonly (readonly [Contestant, Contestant])[] = [
  ...LEVELS.slice(1).map((level, index) => [level, LEVELS[index] ?? 1] as const).toReversed(),
  ['beginner', 1],
];
/** One process plays so many games of a pair, half of them with each colour. */
const GAMES_PER_JOB = 10;

interface Job {
  pair: readonly [Contestant, Contestant];
  seed: number;
}

const runJob = (job: Job): Promise<MatchResult> =>
  new Promise((finish, fail) => {
    execFile(process.execPath, [new URL(import.meta.url).pathname, 'job', JSON.stringify(job)], (error, stdout) =>
      error ? fail(error) : finish(JSON.parse(stdout)),
    );
  });

const measure = async (gameCount: number): Promise<void> => {
  const seeds = Array.from({ length: Math.ceil(gameCount / GAMES_PER_JOB) }, (_, index) => index + 1);
  const jobs = PAIRS.flatMap(pair => seeds.map(seed => ({ pair, seed })));
  const totals = new Map(PAIRS.map(pair => [pair, { wins: 0, draws: 0, losses: 0 }]));
  const work = async (): Promise<void> => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const result = await runJob(job);
      const total = totals.get(job.pair);
      if (total) for (const key of ['wins', 'draws', 'losses'] as const) total[key] += result[key];
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, work));
  for (const [[stronger, weaker], total] of totals) {
    const { wins, draws, losses } = total;
    console.log(`${stronger} against ${weaker}: +${wins} =${draws} -${losses}, ${(100 * pointsShare(total)).toFixed(1)} %`);
  }
};

const [first = '100', job] = process.argv.slice(2);
if (first === 'job' && job) {
  const { pair, seed } = JSON.parse(job) as Job;
  console.log(JSON.stringify(await playMatch(await loadEngine(), pair, GAMES_PER_JOB, seed)));
} else await measure(Number(first));
