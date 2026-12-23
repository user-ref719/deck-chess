import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { parseMessage } from '../src/parseMessage.ts';
import { Rejection } from '../src/rejection.ts';

const ROOM = {
  type: 'room:create',
  seriesLength: 4,
  timeControl: { initialSeconds: 300, incrementSeconds: 3 },
  setupMinutes: 2,
  playerName: 'Anna',
};

const refusal = (message: unknown): string => {
  try {
    parseMessage(typeof message === 'string' ? message : JSON.stringify(message));
    return 'accepted';
  } catch (error) {
    if (error instanceof Rejection) return error.code;
    throw error;
  }
};

test('a complete message is read, unknown fields are dropped', () => {
  deepEqual(parseMessage(JSON.stringify({ ...ROOM, playerName: ' Anna ', admin: true })), {
    ...ROOM,
    defaultSetup: undefined,
  });
});

test('nonsense is refused', () => {
  const nonsense = [
    '', 'null', '[]', '"move"', '{', '{}', '{"type":5}', '{"type":"toString"}', '{"type":"__proto__"}',
    '{"type":"move"}', '{"type":"move","uci":{}}', '{"type":"room:join","playerName":"A"}',
    '{"type":"draw:claim","uci":7}', '['.repeat(2000),
  ];
  for (const text of nonsense) equal(refusal(text), 'invalidMessage', text);
});

test('names, setups, series lengths and time controls are checked', () => {
  for (const playerName of ['', '   ', 'x'.repeat(31), 'a\nb', 'a\u202Eb', undefined, 5]) {
    equal(refusal({ ...ROOM, playerName }), 'invalidName', String(playerName));
  }
  for (const setup of ['', 'RNBQKBN', 'RNBQKBNRR', 'rnbqkbnr', 'RNBQQBNR', ['RNBQKBNR'], undefined]) {
    equal(refusal({ type: 'setup:submit', setup }), 'invalidSetup', String(setup));
  }
  equal(refusal({ ...ROOM, defaultSetup: 'KKKKKKKK' }), 'invalidSetup');
  equal(refusal({ type: 'setup:default', setup: 'KKKKKKKK' }), 'invalidSetup');
  equal(refusal({ type: 'setup:default' }), 'accepted');
  for (const seriesLength of [undefined, 0, 1, 5, 10, '4', [4]]) {
    equal(refusal({ ...ROOM, seriesLength }), 'invalidSeriesLength', String(seriesLength));
  }
  for (const seriesLength of [null, 4, 6, 8]) equal(refusal({ ...ROOM, seriesLength }), 'accepted');
  for (const initialSeconds of [0, 14, 1.5, -300, 1e9, '300', null]) {
    const timeControl = { initialSeconds, incrementSeconds: 0 };
    equal(refusal({ ...ROOM, timeControl }), 'invalidTimeControl', String(initialSeconds));
  }
  equal(refusal({ ...ROOM, timeControl: undefined }), 'invalidTimeControl');
});

test('the time to build a setup is 1, 2 or 5 minutes', () => {
  for (const setupMinutes of [1, 2, 5]) equal(refusal({ ...ROOM, setupMinutes }), 'accepted');
  for (const setupMinutes of [0, 3, 1.5, -1, 60, 1e9, '2', [2], {}, true]) {
    equal(refusal({ ...ROOM, setupMinutes }), 'invalidSetupTime', String(setupMinutes));
  }
});

test('a page from before the choice existed gets one minute', () => {
  const { setupMinutes: _, ...older } = ROOM;
  deepEqual(parseMessage(JSON.stringify(older)), { ...ROOM, setupMinutes: 1, defaultSetup: undefined });
});
