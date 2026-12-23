import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { allPgns, closedFilesText, filesText, gameNumberText, kingRuleText, pointsText, seriesEndText } from '../src/seriesText.ts';

const NAMES = ['Anna', 'Boris'] as const;

test('points are written with halves', () => {
  deepEqual([0, 0.5, 1, 2.5].map(pointsText), ['0', '½', '1', '2½']);
});

test('the number of the game names the length of a series', () => {
  equal(gameNumberText(3, null), 'Game 3');
  equal(gameNumberText(3, 8), 'Game 3 of 8');
});

test('the king rule is explained by the files it closes', () => {
  deepEqual([[3], [3, 4], [0, 3, 4]].map(filesText), ['the d-file', 'the d- and e-files', 'the a-, d- and e-files']);
  equal(kingRuleText([]), undefined);
  equal(kingRuleText([3])?.includes('already started on the d-file, so it cannot'), true);
  equal(kingRuleText([0, 1, 2, 3, 4, 5, 6])?.startsWith('Your king can only start on the h-file'), true);
});

test('the end of a series names the winner first', () => {
  equal(seriesEndText({ winner: 1, reason: 'score' }, NAMES, [0.5, 2.5]), 'Boris wins the series 2½ – ½.');
  equal(seriesEndText({ winner: null, reason: 'score' }, NAMES, [2, 2]), 'The series is drawn 2 – 2.');
  equal(seriesEndText({ winner: 0, reason: 'left' }, NAMES, [0, 1]), 'Boris has left the series. Anna wins it.');
});

test('all PGNs together are separated by an empty line', () => {
  equal(allPgns([{ pgn: '[A]\n\n1. e4 1-0\n' }, { pgn: '[B]\n\n0-1\n' }]), '[A]\n\n1. e4 1-0\n\n[B]\n\n0-1\n');
});

test('the files that a king has used are told by name', () => {
  equal(closedFilesText('Boris', []), undefined);
  equal(closedFilesText('Boris', [1]), 'Boris can’t put the king on b again.');
  equal(closedFilesText('Boris', [0, 1, 7]), 'Boris can’t put the king on a, b or h again.');
  equal(closedFilesText('Boris', [0, 1, 3, 4, 5, 6, 7]), 'Boris can only put the king on c now.');
  equal(closedFilesText('You', [0, 1, 3, 4, 5, 6, 7]), 'You can only use c now.');
});
