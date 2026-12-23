import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { ComputerMemory, MATCH_KEY } from '../../src/computer/computerMemory.ts';
import type { SavedMatch } from '../../src/computer/computerPlay.ts';
import { LEVELS } from '../../src/computer/levels.ts';

const MATCH: SavedMatch = {
  level: 2,
  seriesLength: 4,
  playerName: 'Anna',
  color: undefined,
  games: [{ setups: ['RNBQKBNR', 'KRRBBNNQ'], white: 0, winner: null, reason: 'agreement', pgn: '1. e4 1/2-1/2' }],
  leftBy: undefined,
  game: { setups: ['RNBQKBNR', 'KRRBBNNQ'], white: 0, moves: ['e2e4'], outcome: undefined },
};

const memoryWith = (text: string): ComputerMemory =>
  new ComputerMemory({ getItem: key => (key === MATCH_KEY ? text : null), setItem: () => {} });

const withoutGaps = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

test('a match can be read again and be forgotten', () => {
  const memory = new ComputerMemory(undefined);
  equal(memory.match, undefined);
  memory.match = MATCH;
  deepEqual(memory.match, withoutGaps(MATCH));
  memory.match = undefined;
  equal(memory.match, undefined);
});

test('a match from the time of the five levels goes on with the same strength', () => {
  const levels = [1, 2, 3, 4, 5].map(level => memoryWith(JSON.stringify({ ...MATCH, level })).match?.level);
  deepEqual(levels, [1, 2, 4, 6, 8]);
  equal(memoryWith(JSON.stringify({ ...MATCH, level: 6 })).match, undefined);
});

test('a match keeps its level however often it is saved and read', () => {
  const store = new Map<string, string>();
  const memory = new ComputerMemory({
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, value),
  });
  for (const level of LEVELS) {
    memory.match = { ...MATCH, level };
    memory.match = memory.match;
    equal(memory.match?.level, level);
  }
});

test('damaged contents count as no match', () => {
  deepEqual(memoryWith(JSON.stringify({ ...MATCH, levelCount: 8 })).match, withoutGaps(MATCH));
  const damages: object[] = [
    { level: 9 },
    { level: '2' },
    { seriesLength: 5 },
    { playerName: 7 },
    { color: 'red' },
    { games: null },
    { games: [{ ...MATCH.games[0], winner: 2 }] },
    { games: [{ ...MATCH.games[0], reason: 'boredom' }] },
    { leftBy: 'Anna' },
    { game: { ...MATCH.game, setups: ['RNBQKBNR'] } },
    { game: { ...MATCH.game, outcome: { reason: 'agreement', winner: 'red' } } },
  ];
  for (const damage of damages) equal(memoryWith(JSON.stringify({ ...MATCH, levelCount: 8, ...damage })).match, undefined);
  for (const text of ['{"level":', '7', '[]', '']) equal(memoryWith(text).match, undefined);
});
