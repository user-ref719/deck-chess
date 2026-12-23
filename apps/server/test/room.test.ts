import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import { BLITZ, play, runningGame, setupPhase, submitSetups, TestLobby } from './support/fakePlayers.ts';

describe('creating and joining', () => {
  test('the creator waits with an invite link until the opponent joins', () => {
    const { anna, boris, roomId } = setupPhase();
    equal(anna.last('room:created').inviteLink, `https://example.org/?room=${roomId}`);
    deepEqual(anna.received.map(({ type }) => type), ['room:created', 'room:state', 'room:state']);
    const state = boris.last('room:state');
    equal(state.phase, 'setup');
    equal(state.you, 1);
    equal(state.setupEndsInMs, 60_000);
    deepEqual(state.players.map(({ name, connected, ready }) => [name, connected, ready]), [
      ['Anna', true, false],
      ['Boris', true, false],
    ]);
  });

  test('a third person cannot enter, in any phase, and learns nothing', () => {
    const players = setupPhase();
    const { test, roomId, anna } = players;
    const tryToJoin = (): void => {
      const stranger = test.connect();
      equal(stranger.refused({ type: 'room:join', roomId, playerName: 'Eve' }), 'roomFull');
      equal(stranger.refused({ type: 'move', uci: 'e2e4' }), 'notInRoom');
      equal(stranger.refused({ type: 'resign' }), 'notInRoom');
      equal(stranger.received.length, 3);
    };
    tryToJoin();
    submitSetups(players);
    anna.loseConnection();
    tryToJoin();
    players.boris.send({ type: 'resign' });
    tryToJoin();
  });

  test('a player can only be in one room, and only in one that exists', () => {
    const { test, roomId, anna } = setupPhase();
    equal(anna.refused({ type: 'room:join', roomId, playerName: 'Anna' }), 'alreadyInRoom');
    equal(test.connect().refused({ type: 'room:join', roomId: 'nowhere', playerName: 'Eve' }), 'roomNotFound');
  });

  test('colours are drawn, not given to the creator', () => {
    const test = new TestLobby();
    test.firstPlayerColor = 'black';
    const players = setupPhase({ test });
    submitSetups(players, 'NRKBBQRN', 'RNBQKBNR');
    equal(players.anna.last('game:start').you, 'black');
    equal(players.boris.last('game:start').you, 'white');
    deepEqual(players.anna.last('game:start').setups, { white: 'RNBQKBNR', black: 'NRKBBQRN' });
    deepEqual(players.anna.last('game:start').names, { white: 'Boris', black: 'Anna' });
  });
});

describe('setup phase', () => {
  test('it lasts as long as the creator has chosen, in every game', () => {
    const players = setupPhase({ setupMinutes: 5 });
    const { test, anna, boris } = players;
    equal(boris.last('room:state').setupMinutes, 5);
    for (const _ of ['first game', 'rematch']) {
      equal(boris.last('room:state').setupEndsInMs, 300_000);
      test.time.advance(299_999);
      equal(anna.last('room:state').phase, 'setup');
      test.time.advance(1);
      equal(anna.last('room:state').phase, 'playing');
      anna.send({ type: 'resign' });
      anna.send({ type: 'rematch:offer' });
      boris.send({ type: 'rematch:accept' });
    }
  });

  test('the game starts when both setups are there; a setup is final', () => {
    const { anna, boris } = setupPhase();
    anna.send({ type: 'setup:submit', setup: 'NRKBBQRN' });
    equal(anna.refused({ type: 'setup:submit', setup: 'RNBQKBNR' }), 'setupAlreadySubmitted');
    deepEqual(boris.last('room:state').players.map(({ ready }) => ready), [true, false]);
    equal(anna.count('game:start') + boris.count('game:start'), 0);
    boris.send({ type: 'setup:submit', setup: 'RNBQKBNR' });
    deepEqual(anna.last('game:start').setups, { white: 'NRKBBQRN', black: 'RNBQKBNR' });
    equal(anna.last('game:start').startFen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/NRKBBQRN w Gha - 0 1');
    equal(boris.refused({ type: 'setup:submit', setup: 'RNBQKBNR' }), 'notInSetupPhase');
  });

  test('when the time runs out, the default setup is used, or else the classical one', () => {
    const { test, anna, boris } = setupPhase({ annasDefault: 'BBNNRRQK' });
    test.time.advance(59_999);
    equal(anna.count('game:start'), 0);
    test.time.advance(1);
    deepEqual(boris.last('game:start').setups, { white: 'BBNNRRQK', black: 'RNBQKBNR' });
  });

  test('a submitted setup counts more than the default one', () => {
    const { test, anna, boris } = setupPhase({ annasDefault: 'BBNNRRQK' });
    anna.send({ type: 'setup:submit', setup: 'NRKBBQRN' });
    test.time.advance(60_000);
    equal(boris.last('game:start').setups.white, 'NRKBBQRN');
  });

  test('the default setup can be changed or withdrawn until the reveal', () => {
    for (const setup of ['NRKBBQRN', undefined]) {
      const { test, anna, boris } = setupPhase({ annasDefault: 'BBNNRRQK' });
      anna.send({ type: 'setup:default', setup });
      test.time.advance(60_000);
      equal(boris.last('game:start').setups.white, setup ?? 'RNBQKBNR');
    }
  });
});

describe('rematch', () => {
  const finishedGame = () => {
    const players = runningGame();
    equal(players.anna.refused({ type: 'rematch:offer' }), 'gameNotFinished');
    players.anna.send({ type: 'resign' });
    return players;
  };

  test('leads to a new setup phase and a second game in the same room', () => {
    const players = finishedGame();
    const { test, anna, boris } = players;
    anna.send({ type: 'rematch:offer' });
    equal(boris.last('room:state').rematchOfferedBy, 0);
    equal(anna.refused({ type: 'rematch:accept' }), 'noRematchOffer');
    boris.send({ type: 'rematch:accept' });
    const { phase, rematchOfferedBy, setupEndsInMs, players: states } = anna.last('room:state');
    deepEqual([phase, rematchOfferedBy, setupEndsInMs], ['setup', null, 60_000]);
    deepEqual(states.map(({ ready }) => ready), [false, false]);

    submitSetups(players, 'BBNNRRQK', 'QKRRNNBB');
    deepEqual(anna.last('game:start').setups, { white: 'QKRRNNBB', black: 'BBNNRRQK' });
    test.time.advance(10_000);
    boris.send({ type: 'move', uci: 'e2e4' });
    anna.send({ type: 'resign' });
    equal(anna.last('game:end').result, '1-0');
    equal(test.savedGames.length, 2);
  });

  test('two offers are an agreement; one offer without an answer is not', () => {
    const { anna, boris } = finishedGame();
    equal(boris.refused({ type: 'rematch:accept' }), 'noRematchOffer');
    boris.send({ type: 'rematch:offer' });
    boris.send({ type: 'rematch:offer' });
    equal(anna.last('room:state').phase, 'finished');
    anna.send({ type: 'rematch:offer' });
    equal(anna.last('room:state').phase, 'setup');
  });
});

describe('closing rooms', () => {
  const { emptyRoomMs, finishedRoomMs, roomSweepMs } = DEFAULT_SETTINGS;

  test('an empty waiting room disappears after a while, an occupied one stays', () => {
    const test = new TestLobby();
    const anna = test.connect();
    anna.send({ type: 'room:create', seriesLength: null, timeControl: BLITZ, playerName: 'Anna' });
    test.time.advance(10 * emptyRoomMs);
    equal(test.lobby.roomCount, 1);
    anna.loseConnection();
    test.time.advance(emptyRoomMs - roomSweepMs);
    equal(test.lobby.roomCount, 1);
    test.time.advance(2 * roomSweepMs);
    equal(test.lobby.roomCount, 0);
    const { roomId, playerToken } = anna.last('room:created');
    equal(test.connect().refused({ type: 'room:reconnect', roomId, playerToken }), 'roomNotFound');
  });

  test('a running game is never removed, even if both players are gone', () => {
    const { test, anna, boris } = runningGame({ timeControl: { initialSeconds: 3 * 3600, incrementSeconds: 0 } });
    anna.loseConnection();
    boris.loseConnection();
    test.time.advance(3 * 3600_000 - 1);
    equal(test.savedGames.length, 0);
    equal(test.lobby.roomCount, 1);
    test.time.advance(1);
    equal(test.savedGames[0]?.reason, 'timeout');
    test.time.advance(emptyRoomMs - 2 * roomSweepMs);
    equal(test.lobby.roomCount, 1);
    test.time.advance(3 * roomSweepMs);
    equal(test.lobby.roomCount, 0);
  });

  test('a finished room is closed in the end, even if players stay', () => {
    const { test, anna, boris } = runningGame();
    anna.send({ type: 'resign' });
    test.time.advance(finishedRoomMs + roomSweepMs);
    equal(test.lobby.roomCount, 0);
    deepEqual([anna.closedBecause, boris.closedBecause], ['roomClosed', 'roomClosed']);
  });

  test('no more rooms than the server can hold', () => {
    const { test } = setupPhase({ test: new TestLobby({ maxRooms: 1 }) });
    const message = { type: 'room:create', seriesLength: null, timeControl: BLITZ, playerName: 'Eve' } as const;
    equal(test.connect().refused(message), 'serverFull');
  });
});

test('a finished game is saved as PGN and sent to both players', () => {
  const players = runningGame();
  play(players, 'f2f3 e7e5 g2g4 d8h4');
  const { anna, boris, test: { savedGames } } = players;
  const { result, reason, pgn } = anna.last('game:end');
  deepEqual([result, reason], ['0-1', 'checkmate']);
  deepEqual(boris.last('game:end'), anna.last('game:end'));
  deepEqual(savedGames.map(game => [game.result, game.reason, game.pgn]), [[result, reason, pgn]]);
  equal(pgn.endsWith('\n\n1. f3 e5 2. g4 Qh4# 0-1\n'), true);
  equal(anna.refused({ type: 'move', uci: 'a2a3' }), 'gameNotRunning');
});
