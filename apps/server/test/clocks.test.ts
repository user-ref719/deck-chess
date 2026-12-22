import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { play, runningGame, setupPhase, submitSetups, type TwoPlayers } from './support/fakePlayers.ts';

const clocksOf = ({ boris }: TwoPlayers) => boris.last('move:ok').clocks;

describe('after the reveal', () => {
  test('neither clock runs for 10 seconds and no move is accepted', () => {
    const players = setupPhase();
    const { test, anna } = players;
    submitSetups(players);
    deepEqual(anna.last('game:start').clocks, {
      whiteMs: 300_000, blackMs: 300_000, running: 'white', startsInMs: 10_000,
    });
    test.time.advance(9999);
    equal(anna.refused({ type: 'move', uci: 'e2e4' }), 'clockNotStarted');
    test.time.advance(1);
    play(players, 'e2e4');
    equal(clocksOf(players).whiteMs, 303_000);
  });

  test("then White's clock runs", () => {
    const players = runningGame();
    players.test.time.advance(7000);
    play(players, 'e2e4');
    deepEqual(clocksOf(players), { whiteMs: 296_000, blackMs: 300_000, running: 'black', startsInMs: 0 });
  });
});

describe('time', () => {
  test('is measured by the server and increased after each move', () => {
    const players = runningGame();
    const { test, anna, boris } = players;
    test.time.advance(10_000);
    anna.sendText('{"type":"move","uci":"e2e4","clocks":{"whiteMs":999999},"spentMs":0}');
    test.time.advance(20_000);
    boris.send({ type: 'move', uci: 'e7e5' });
    deepEqual(clocksOf(players), { whiteMs: 293_000, blackMs: 283_000, running: 'white', startsInMs: 0 });
  });

  test('a refused move neither stops the clock nor changes the game', () => {
    const players = runningGame();
    const { test, anna, boris } = players;
    test.time.advance(1000);
    for (const uci of ['e2e5', 'e1h1', 'nonsense', 'P@e4', 'e2e4q']) equal(anna.refused({ type: 'move', uci }), 'illegalMove', uci);
    equal(boris.refused({ type: 'move', uci: 'e7e5' }), 'notYourTurn');
    equal(boris.count('move:ok'), 0);
    test.time.advance(1000);
    play(players, 'e2e4');
    equal(clocksOf(players).whiteMs, 301_000);
  });
});

describe('flag fall', () => {
  test('ends the game at that moment, without any message from a player', () => {
    const players = runningGame();
    const { test, anna, boris } = players;
    play(players, 'e2e4');
    test.time.advance(299_999);
    equal(anna.count('game:end'), 0);
    test.time.advance(1);
    const { result, reason, clocks, pgn } = boris.last('game:end');
    deepEqual([result, reason], ['1-0', 'timeout']);
    deepEqual(clocks, { whiteMs: 303_000, blackMs: 0, running: null, startsInMs: 0 });
    equal(pgn.includes('[Termination "time forfeit"]'), true);
    deepEqual(anna.last('game:end'), boris.last('game:end'));
  });

  test('comes on time for a player with little time left, however much the opponent has', () => {
    const players = runningGame();
    const { test, anna, boris } = players;
    play(players, 'e2e4');
    test.time.advance(290_000);
    boris.send({ type: 'move', uci: 'e7e5' });
    test.time.advance(20_000);
    anna.send({ type: 'move', uci: 'g1f3' });
    test.time.advance(12_999);
    equal(anna.count('game:end'), 0);
    test.time.advance(1);
    deepEqual([anna.last('game:end').result, anna.last('game:end').reason], ['1-0', 'timeout']);
  });

  test('a move that comes after it is too late, even if the timer has not run yet', () => {
    const { test, anna, boris } = runningGame();
    test.time.advanceWithoutAlarms(300_000);
    equal(anna.refused({ type: 'move', uci: 'e2e4' }), 'gameNotRunning');
    equal(boris.count('move:ok'), 0);
    equal(boris.last('game:end').result, '0-1');
  });

  test('neither can the player escape by a claim, an agreement or resigning', () => {
    for (const type of ['draw:accept', 'draw:claim', 'resign', 'win:claim'] as const) {
      const { test, anna, boris } = runningGame();
      boris.send({ type: 'draw:offer' });
      test.time.advanceWithoutAlarms(300_000);
      equal(anna.refused({ type }), 'gameNotRunning');
      equal(boris.last('game:end').reason, 'timeout', type);
    }
  });

  test('happens once: a mate just in time stands', () => {
    const players = runningGame();
    play(players, 'f2f3 e7e5 g2g4');
    players.test.time.advance(302_999);
    players.boris.send({ type: 'move', uci: 'd8h4' });
    players.test.time.advance(600_000);
    equal(players.anna.last('game:end').reason, 'checkmate');
    equal(players.anna.count('game:end'), 1);
    equal(players.test.savedGames.length, 1);
  });
});
