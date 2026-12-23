import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import type { PlayedGame } from 'rules';
import type { Clocks } from 'server/protocol';
import { readServerUrl } from '../../src/online/network.ts';
import { clockNow, clockText, countdownText, problemText, timeControlText, timeLeft, timeoutText } from '../../src/online/onlineText.ts';

test('a chess clock rounds down and shows tenths when time is short', () => {
  const texts = [3_600_000, 300_000, 61_999, 10_000, 9_999, 50, 0].map(clockText);
  deepEqual(texts, ['1:00:00', '5:00', '1:01', '0:10', '0:09.9', '0:00.0', '0:00.0']);
});

test('a countdown reaches 0:00 only when it is over', () => {
  deepEqual([60_000, 59_001, 1, 0].map(countdownText), ['1:00', '1:00', '0:01', '0:00']);
});

test('time runs from the moment it was read and never below zero', () => {
  deepEqual([timeLeft(5000, 100, 100), timeLeft(5000, 100, 2100), timeLeft(5000, 100, 9000)], [5000, 3000, 0]);
});

test("only the running player's clock moves, and only after the look time", () => {
  const clocks: Clocks = { whiteMs: 60_000, blackMs: 50_000, running: 'white', startsInMs: 10_000 };
  equal(clockNow(clocks, 0, 'white', 9_000), 60_000);
  equal(clockNow(clocks, 0, 'white', 13_000), 57_000);
  equal(clockNow(clocks, 0, 'black', 13_000), 50_000);
});

test('time controls and problems have a text', () => {
  equal(timeControlText({ initialSeconds: 300, incrementSeconds: 3 }), '5 + 3');
  equal(problemText({ code: 'roomNotFound', message: 'server text' }).includes('server restarts'), true);
  equal(problemText({ code: 'serverFull', message: 'server text' }), 'server text');
});

test('players learn which setup is played for them when the time runs out', () => {
  const cannon = { name: 'Cannon', code: 'BBNNRRQK' };
  const after = (...codes: string[]): PlayedGame[] => codes.map(code => ({ setups: [code, code], white: 0, winner: null }));
  equal(timeoutText([], 4, 0, cannon), 'your default setup “Cannon”');
  equal(timeoutText([], 4, 0, undefined), 'the classical setup');
  equal(timeoutText(after('NRKBBQRN'), null, 0, cannon), 'your previous setup');
  equal(timeoutText(after('BBNNRRQK'), 4, 0, cannon), 'the mirror image of your previous setup');
  equal(timeoutText(after('NRKBBQRN', 'NRQBBKRN'), 4, 0, undefined), 'a random setup that the king rule allows');
});

test("the server's address may be written without https", () => {
  equal(readServerUrl('chess.example.org')?.href, 'https://chess.example.org/');
  equal(readServerUrl(' https://chess.example.org/ ')?.href, 'https://chess.example.org/');
  equal(readServerUrl('http://localhost:3000')?.href, 'http://localhost:3000/');
  for (const nothing of [undefined, '', '  ', 'https://']) equal(readServerUrl(nothing), undefined);
});
