import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { Position } from 'rules';
import { withOutput } from '../../src/analysis/evaluation.ts';
import { endScore, scoreText, startText, winningChances } from '../../src/analysis/score.ts';

test('scores are written from White’s point of view', () => {
  deepEqual([80, -120, 4, -4, 5, 1234].map(cp => scoreText({ cp })), ['+0.8', '-1.2', '0.0', '0.0', '+0.1', '+12.3']);
  equal(scoreText({ mate: 3, winner: 'white' }), '#3');
  equal(scoreText({ mate: 3, winner: 'black' }), '#-3');
  equal(scoreText({ mate: 0, winner: 'black' }), '#');
});

test('from -0.6 to +0.6 a starting position is about equal', () => {
  deepEqual([-70, -64, 0, 60, 64, 66].map(cp => startText({ cp })), [
    '-0.7', 'about equal', 'about equal', 'about equal', 'about equal', '+0.7',
  ]);
  equal(startText({ mate: 5, winner: 'white' }), '#5');
});

test('winning chances grow with the score and are the same for both sides', () => {
  equal(winningChances({ cp: 0 }), 0);
  equal(winningChances({ cp: 100 }).toFixed(3), '0.182');
  equal(winningChances({ cp: 250 }), -winningChances({ cp: -250 }));
  const rising = [{ cp: 900 }, { mate: 12, winner: 'white' }, { mate: 1, winner: 'white' }, { mate: 0, winner: 'white' }] as const;
  const chances = rising.map(winningChances);
  deepEqual(chances, [...chances].sort((a, b) => a - b));
});

test('a finished game needs no engine', () => {
  deepEqual(endScore(Position.fromFen('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w HAha - 1 3')), { mate: 0, winner: 'black' });
  deepEqual(endScore(Position.fromFen('k7/2Q5/2K5/8/8/8/8/8 b - - 0 1')), { cp: 0 });
  equal(endScore(Position.fromFen('k7/8/2K5/2Q5/8/8/8/8 b - - 0 1')), undefined);
});

test('the engine’s output is turned to White’s point of view', () => {
  const line = 'info depth 12 seldepth 17 multipv 1 score cp 35 nodes 5 nps 5 tbhits 0 time 3 pv e7e5 g1f3';
  deepEqual(withOutput(undefined, line, 'black'), {
    depth: 12, lines: [{ score: { cp: -35 }, moves: ['e7e5', 'g1f3'] }], score: { cp: -35 },
  });
  deepEqual(withOutput(undefined, line.replace('cp 35', 'mate -2'), 'black')?.score, { mate: 2, winner: 'white' });
  deepEqual(withOutput(undefined, line.replace('cp 35', 'mate 2'), 'black')?.score, { mate: 2, winner: 'black' });
});

test('several lines keep their order, and bounds and other output are left out', () => {
  const output = [
    'info depth 9 seldepth 9 multipv 1 score cp 50 nodes 1 pv e2e4',
    'info depth 9 seldepth 9 multipv 2 score cp 40 nodes 1 pv d2d4 d7d5',
    'info depth 10 seldepth 12 multipv 1 score cp 900 lowerbound nodes 1 pv g1f3',
    'info depth 10 currmove e2e4 currmovenumber 1',
    'bestmove e2e4 ponder e7e5',
  ];
  const evaluation = output.reduce<ReturnType<typeof withOutput>>((known, text) => withOutput(known, text, 'white'), undefined);
  equal(evaluation?.depth, 9);
  deepEqual(evaluation?.lines.map(({ moves }) => moves[0]), ['e2e4', 'd2d4']);
});
