import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type EndReason, type PlayerNumber, Position, type SeriesEnd } from 'rules';
import type { HistoryEntry } from 'server/protocol';
import { GameRecord } from '../src/gameRecord.ts';
import { browsingCues, type Cue, moveCues, resultCues } from '../src/soundCues.ts';

/** As in the table of Section 4.1 of DESIGN.md: sound, start, speed, volume. */
type Row = [Cue['sound'], number, number, number];

const rows = (cues: readonly Cue[]): Row[] =>
  cues.map(({ sound, at, rate, volume }) => [sound, Math.round(at * 1000) / 1000, rate, volume]);

/** The sounds of a real move, so that the test also covers what the rules engine says about it. */
const soundsOf = (fen: string, san: string): Row[] => {
  const position = Position.fromFen(fen);
  const move = position.parseSan(san);
  if (!move) throw new Error(`Not legal: ${san}`);
  const record = new GameRecord(position);
  record.play(move);
  return rows(moveCues(record.snapshot()));
};

const MOVE: Row = ['move', 0, 1, 1];
const CAPTURE: Row = ['capture', 0, 1, 1];
const CASTLING: Row[] = [MOVE, ['move', 0.13, 0.94, 0.85]];
const MATE: Row[] = [['move', 0.18, 0.6, 1], ['move', 0.32, 0.5, 1]];
const STALEMATE: Row = ['move', 0.18, 0.7, 0.7];

describe('the sounds of a move', () => {
  const MOVES: { name: string; fen: string; san: string; expected: Row[] }[] = [
    { name: 'a quiet move', fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', san: 'e4', expected: [MOVE] },
    { name: 'a capture', fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', san: 'exd5', expected: [CAPTURE] },
    { name: 'en passant', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', san: 'exd6', expected: [CAPTURE] },
    { name: 'castling', fen: '4k3/8/8/8/8/8/8/4K2R w H - 0 1', san: 'O-O', expected: CASTLING },
    { name: 'long castling', fen: '4k3/8/8/8/8/8/8/R3K3 w A - 0 1', san: 'O-O-O', expected: CASTLING },
    {
      name: 'check', fen: '4k3/8/8/8/8/8/8/R5K1 w - - 0 1', san: 'Ra8+',
      expected: [MOVE, ['notify', 0.09, 1.5, 0.5]],
    },
    {
      name: 'check by a capture', fen: 'n3k3/8/8/8/8/8/8/R5K1 w - - 0 1', san: 'Rxa8+',
      expected: [CAPTURE, ['notify', 0.2, 1.5, 0.5]],
    },
    {
      name: 'castling with check: the alert follows the two strokes', fen: '5k2/8/8/8/8/8/8/4K2R w H - 0 1', san: 'O-O+',
      expected: [...CASTLING, ['notify', 0.22, 1.5, 0.5]],
    },
    {
      name: 'promotion', fen: '8/P7/8/8/8/8/k7/4K3 w - - 0 1', san: 'a8=N',
      expected: [MOVE, ['notify', 0.1, 1.2, 0.45], ['notify', 0.2, 1.5, 0.45], ['notify', 0.3, 1.8, 0.45]],
    },
    {
      name: 'promotion by a capture, stronger than check', fen: '1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1', san: 'axb8=Q+',
      expected: [CAPTURE, ['notify', 0.2, 1.2, 0.45], ['notify', 0.3, 1.5, 0.45], ['notify', 0.4, 1.8, 0.45]],
    },
    { name: 'checkmate', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', san: 'Ra8#', expected: [MOVE, ...MATE] },
    {
      name: 'checkmate by a capture', fen: 'n5k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', san: 'Rxa8#',
      expected: [CAPTURE, ...MATE],
    },
    {
      name: 'checkmate, stronger than promotion', fen: '6k1/P4ppp/8/8/8/8/8/6K1 w - - 0 1', san: 'a8=Q#',
      expected: [MOVE, ...MATE],
    },
    {
      name: 'checkmate, stronger than castling', fen: '4rkr1/4p1p1/8/8/8/8/8/4K2R w H - 0 1', san: 'O-O#',
      expected: [MOVE, ...MATE],
    },
    { name: 'stalemate', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', san: 'Qg6', expected: [MOVE, STALEMATE] },
    { name: 'stalemate by a capture', fen: '7k/8/5Kp1/8/8/8/8/6Q1 w - - 0 1', san: 'Qxg6', expected: [CAPTURE, STALEMATE] },
    {
      name: 'stalemate, stronger than promotion', fen: '8/k1P5/2K5/8/8/8/8/8 w - - 0 1', san: 'c8=Q',
      expected: [MOVE, STALEMATE],
    },
  ];
  for (const { name, fen, san, expected } of MOVES) {
    test(name, () => deepEqual(soundsOf(fen, san), expected));
  }

  test('a game without a move is silent', () => {
    deepEqual(moveCues({ sans: [], end: undefined }), []);
  });
});

describe('the result', () => {
  const game = (winner: PlayerNumber | null, reason: EndReason): HistoryEntry => ({
    setups: ['RNBQKBNR', 'RNBQKBNR'], white: 0, winner, reason, pgn: '',
  });
  const soundFor = (
    listener: PlayerNumber | undefined,
    games: readonly HistoryEntry[],
    seriesEnd: SeriesEnd | null | undefined,
  ): string => resultCues(games, seriesEnd, listener).map(({ sound }) => sound).join();

  test('the winner, the loser and both players of a draw hear their own sound', () => {
    const won = [game(1, 'resignation')];
    deepEqual([soundFor(1, won, null), soundFor(0, won, null)], ['win', 'loss']);
    const drawn = [game(null, 'agreement')];
    deepEqual([soundFor(1, drawn, null), soundFor(0, drawn, null)], ['draw', 'draw']);
  });

  test('on one device there is only the winning sound or the draw', () => {
    for (const winner of [0, 1] as const) equal(soundFor(undefined, [game(winner, 'checkmate')], undefined), 'win');
    equal(soundFor(undefined, [game(null, 'stalemate')], undefined), 'draw');
  });

  test('the last game of a series gives way to the series, also after checkmate and stalemate', () => {
    const lastWon = [game(0, 'checkmate')];
    equal(soundFor(0, lastWon, { winner: null, reason: 'score' }), 'draw');
    equal(soundFor(0, lastWon, { winner: 1, reason: 'score' }), 'loss');
    const lastDrawn = [game(null, 'stalemate')];
    equal(soundFor(0, lastDrawn, { winner: 0, reason: 'score' }), 'win');
    equal(soundFor(1, lastDrawn, { winner: 0, reason: 'score' }), 'loss');
    equal(soundFor(undefined, lastDrawn, { winner: 1, reason: 'score' }), 'win');
  });

  test('waits for the move that ended the game, but only for what is left of it', () => {
    const start = (reason: EndReason, secondsSinceMove?: number): number | undefined =>
      resultCues([game(null, reason)], null, 0, secondsSinceMove)[0]?.at;
    deepEqual(
      (['checkmate', 'stalemate', 'insufficientMaterial', 'fivefoldRepetition', 'seventyFiveMoveRule'] as const).map(
        reason => start(reason),
      ),
      [0.75, 0.65, 0.65, 0.65, 0.65],
    );
    equal(start('checkmate', 0.25), 0.5);
    equal(start('checkmate', 3), 0);
    for (const reason of ['resignation', 'timeout', 'agreement', 'threefoldRepetition'] as const) equal(start(reason, 0.1), 0);
  });
});

test('browsing plays the last move of the position shown, without notifications, mate and result', () => {
  const sans = ['e4', 'exd5', 'O-O', 'O-O+', 'Qxf7+', 'a8=Q', 'bxa8=Q+', 'Qh4#'];
  const heard = sans.map((_, index) => rows(browsingCues(sans, index + 1)));
  deepEqual(heard, [[MOVE], [CAPTURE], CASTLING, CASTLING, [CAPTURE], [MOVE], [CAPTURE], [MOVE]]);
  deepEqual(rows(browsingCues(sans, 0)), [MOVE]);
});
