import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { play, runningGame, setupPhase } from './support/fakePlayers.ts';

const winClaimInMs = (players: { winClaimInMs: number | null }[]): (number | null)[] =>
  players.map(player => player.winClaimInMs);

describe('coming back', () => {
  test('with the player token the player gets the running game back', () => {
    const players = runningGame();
    const { test, roomId, anna, boris } = players;
    play(players, 'e2e4 e7e5');
    boris.send({ type: 'draw:offer' });
    anna.loseConnection();
    deepEqual(boris.last('room:state').players.map(({ connected }) => connected), [false, true]);
    test.time.advance(20_000);

    const again = test.reconnect(roomId, anna.last('room:created').playerToken);
    deepEqual(boris.last('room:state').players.map(({ connected }) => connected), [true, true]);
    const sync = again.last('game:sync');
    deepEqual([sync.you, sync.moves, sync.drawOfferedBy], ['white', ['e2e4', 'e7e5'], 'black']);
    equal(sync.fen, boris.last('move:ok').fen);
    deepEqual(sync.clocks, { whiteMs: 283_000, blackMs: 303_000, running: 'white', startsInMs: 0 });
    again.send({ type: 'move', uci: 'g1f3' });
    equal(boris.last('move:ok').san, 'Nf3');
  });

  test('also in the setup phase, where the submitted setup is kept', () => {
    const { test, roomId, anna, boris } = setupPhase();
    boris.send({ type: 'setup:submit', setup: 'NRKBBQRN' });
    boris.loseConnection();
    const again = test.reconnect(roomId, boris.last('room:joined').playerToken);
    equal(again.last('room:state').players[1]?.ready, true);
    anna.send({ type: 'setup:submit', setup: 'RNBQKBNR' });
    equal(again.last('game:start').setups.black, 'NRKBBQRN');
  });

  test('also after the end, to see the result', () => {
    const { test, roomId, anna, boris } = runningGame();
    anna.loseConnection();
    boris.send({ type: 'resign' });
    const again = test.reconnect(roomId, anna.last('room:created').playerToken);
    deepEqual(again.received.map(({ type }) => type), ['room:history', 'room:state', 'game:sync', 'game:end']);
    equal(again.last('game:end').result, '1-0');
  });

  test('nobody else can take the seat', () => {
    const { test, roomId, anna, boris } = runningGame();
    anna.loseConnection();
    for (const playerToken of ['', roomId, 'Anna', anna.last('room:created').playerToken.slice(1)]) {
      equal(test.connect().refused({ type: 'room:reconnect', roomId, playerToken }), 'wrongPlayerToken');
    }
    equal(test.connect().refused({ type: 'room:join', roomId, playerName: 'Anna' }), 'roomFull');
    equal(boris.last('room:state').players[0]?.connected, false);

    const otherRoom = setupPhase({ test });
    const { playerToken } = anna.last('room:created');
    equal(test.connect().refused({ type: 'room:reconnect', roomId: otherRoom.roomId, playerToken }), 'wrongPlayerToken');
  });

  test('a newer connection replaces the older one, which can no longer do anything', () => {
    const { test, roomId, anna, boris } = runningGame();
    const again = test.reconnect(roomId, anna.last('room:created').playerToken);
    equal(anna.closedBecause, 'replaced');
    anna.send({ type: 'resign' });
    anna.loseConnection();
    equal(boris.count('game:end'), 0);
    equal(boris.last('room:state').players[0]?.connected, true);
    again.send({ type: 'move', uci: 'e2e4' });
    equal(boris.last('move:ok').uci, 'e2e4');
  });
});

describe('a disconnected player', () => {
  test('keeps losing time and can lose on time', () => {
    const { test, anna, boris } = runningGame();
    anna.loseConnection();
    test.time.advance(299_999);
    equal(boris.count('game:end'), 0);
    test.time.advance(1);
    deepEqual([boris.last('game:end').result, boris.last('game:end').reason], ['0-1', 'timeout']);
  });

  test('loses if the opponent claims the win after 60 seconds, not earlier', () => {
    const { test, anna, boris } = runningGame();
    equal(boris.refused({ type: 'win:claim' }), 'opponentNotAway');
    anna.loseConnection();
    deepEqual(winClaimInMs(boris.last('room:state').players), [60_000, null]);
    test.time.advance(59_999);
    equal(boris.refused({ type: 'win:claim' }), 'opponentNotAway');
    test.time.advance(1);
    equal(boris.count('game:end'), 0);
    boris.send({ type: 'win:claim' });
    const { result, reason, pgn } = boris.last('game:end');
    deepEqual([result, reason], ['0-1', 'abandonment']);
    equal(pgn.includes('[Termination "abandoned"]'), true);
  });

  test('is safe after coming back; the 60 seconds start again next time', () => {
    const { test, roomId, anna, boris } = runningGame();
    const { playerToken } = anna.last('room:created');
    anna.loseConnection();
    test.time.advance(70_000);
    const again = test.reconnect(roomId, playerToken);
    equal(boris.refused({ type: 'win:claim' }), 'opponentNotAway');
    again.loseConnection();
    test.time.advance(59_999);
    equal(boris.refused({ type: 'win:claim' }), 'opponentNotAway');
  });

  test("the time before White's clock starts does not count", () => {
    const { test, anna, boris } = setupPhase();
    anna.loseConnection();
    boris.send({ type: 'setup:submit', setup: 'RNBQKBNR' });
    test.time.advance(60_000);
    equal(boris.last('game:start').you, 'black');
    deepEqual(winClaimInMs(boris.last('room:state').players), [70_000, null]);
    test.time.advance(69_999);
    equal(boris.refused({ type: 'win:claim' }), 'opponentNotAway');
    test.time.advance(1);
    boris.send({ type: 'win:claim' });
    equal(boris.last('game:end').reason, 'abandonment');
  });
});
