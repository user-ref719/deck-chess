import { deepEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { ChoiceMemory, FIRST_CHOICES, type GameChoices, OPPONENTS, TIME_CONTROLS } from '../../src/home/newGame.ts';
import type { SetupStorage } from '../../src/setupLibrary.ts';

const KEY = 'deck-chess.newGame';

const storageWith = (content: Map<string, string>): SetupStorage => ({
  getItem: key => content.get(key) ?? null,
  setItem: (key, value) => void content.set(key, value),
});

test('a new game offers everything it has always offered', () => {
  deepEqual(OPPONENTS, ['friend', 'computer', 'device']);
  deepEqual(
    TIME_CONTROLS.map(({ initialSeconds, incrementSeconds }) => `${initialSeconds / 60}+${incrementSeconds}`),
    ['3+2', '5+3', '10+0', '10+5', '15+10', '30+20'],
  );
});

test('the last choices are still there after a reload', () => {
  const storage = storageWith(new Map());
  deepEqual(new ChoiceMemory(storage).choices, FIRST_CHOICES);
  const choices: GameChoices = {
    opponent: 'device',
    seriesLength: null,
    timeControl: { initialSeconds: 600, incrementSeconds: 5 },
    level: 4,
  };
  new ChoiceMemory(storage).choices = choices;
  deepEqual(new ChoiceMemory(storage).choices, choices);
});

test('damaged and unknown choices are replaced one by one', () => {
  for (const damaged of ['{oops', '7', 'null', '[]', '{"opponent":"nobody","seriesLength":5,"timeControl":null,"level":99}']) {
    deepEqual(new ChoiceMemory(storageWith(new Map([[KEY, damaged]]))).choices, FIRST_CHOICES, damaged);
  }
  const partly = JSON.stringify({ opponent: 'computer', level: 'x', timeControl: { initialSeconds: 1, incrementSeconds: 1 } });
  deepEqual(new ChoiceMemory(storageWith(new Map([[KEY, partly]]))).choices, { ...FIRST_CHOICES, opponent: 'computer' });
});
