import { deepEqual, equal } from 'node:assert/strict';
import { request, type Socket } from 'node:http';
import { describe, test } from 'node:test';
import { BLITZ, FakeConnection, setupPhase, submitSetups, TestLobby } from './support/fakePlayers.ts';
import { withServer } from './support/onlinePlayers.ts';

const CREATE = { type: 'room:create', seriesLength: null, timeControl: BLITZ, playerName: 'Anna' } as const;
const SECRET = 'BNRKQNRB';

describe('bad messages do not disturb the server', () => {
  test('broken text and binary data get an error; the connection survives', async () => {
    await withServer({}, async ({ connect }) => {
      const player = connect();
      const messages = ['', 'hello', '{"type":', 'null', '[1,2]', '{"type":"constructor"}', new Uint8Array([1, 2, 255])];
      for (const [index, message] of messages.entries()) {
        await player.sendRaw(message);
        equal((await player.wait('error', index + 1)).code, 'invalidMessage');
      }
      equal(await player.isServed(), true);
    });
  });

  test('a huge message closes only the connection it came from', async () => {
    await withServer({}, async ({ connect }) => {
      const [attacker, player] = [connect(), connect()];
      await player.send(CREATE);
      await player.wait('room:created');
      await attacker.sendRaw(JSON.stringify({ type: 'move', uci: 'x'.repeat(5_000_000) }));
      equal(await attacker.closed, 1009);
      equal(await player.isServed(), true);
    });
  });

  test('a flood of messages closes only the connection it came from', async () => {
    await withServer({ settings: { messageBurst: 30, messagesPerSecond: 0 } }, async ({ connect }) => {
      const [attacker, player] = [connect(), connect()];
      await player.send(CREATE);
      await player.wait('room:created');
      await Promise.all(Array.from({ length: 5000 }, () => attacker.sendRaw('{"type":"resign"}')));
      equal(await attacker.closed, 1008);
      equal(attacker.received.length, 31);
      equal(attacker.received.at(-1)?.type === 'error', true);
      equal(await player.isServed(), true);
    });
  });
});

test('the message allowance refills with time', () => {
  const { lobby, time } = new TestLobby({ messageBurst: 5, messagesPerSecond: 1 });
  const patient = new FakeConnection(lobby);
  for (let count = 0; count < 50; count += 1) {
    patient.sendText('x');
    time.advance(1000);
  }
  equal(patient.closedBecause, undefined);
  for (let count = 0; count < 6; count += 1) patient.sendText('x');
  equal(patient.closedBecause, 'tooManyMessages');
});

test('a player who is cut off for flooding counts as disconnected, but can come back', () => {
  const { test, roomId, anna, boris } = setupPhase({ test: new TestLobby({ messageBurst: 5 }) });
  for (let count = 0; count < 10; count += 1) anna.sendText('x');
  equal(boris.last('room:state').players[0]?.connected, false);
  equal(test.reconnect(roomId, anna.last('room:created').playerToken).last('room:state').phase, 'setup');
});

const connectWithoutAnsweringPings = (port: number, firstMessage: string): Promise<Socket> =>
  new Promise(resolve => {
    const headers = {
      Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13',
      'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA==',
    };
    const upgrade = request({ port, path: '/ws', headers });
    upgrade.on('upgrade', (_response, socket) => {
      // A masked text frame, as the WebSocket protocol wants it from clients; the mask is zero.
      const payload = new TextEncoder().encode(firstMessage);
      socket.write(new Uint8Array([0x81, 0x80 | 126, payload.length >> 8, payload.length & 255, 0, 0, 0, 0, ...payload]));
      socket.on('error', () => {});
      socket.resume();
      resolve(socket);
    });
    upgrade.end();
  });

test('a connection that has silently died is noticed', async () => {
  await withServer({ settings: { heartbeatMs: 100 } }, async ({ server, connect }) => {
    const anna = connect();
    await anna.send(CREATE);
    const { roomId } = await anna.wait('room:created');
    const message = JSON.stringify({ type: 'room:join', roomId, playerName: 'Boris' }).padEnd(200);
    await connectWithoutAnsweringPings(server.port, message);
    const connected = async (count: number): Promise<(boolean | undefined)[]> => {
      const { players } = await anna.wait('room:state', count);
      return players.map(player => player.connected);
    };
    deepEqual(await connected(2), [true, true]);
    deepEqual(await connected(3), [true, false]);
    equal(await anna.isServed(), true);
  });
});

describe('being reachable', () => {
  test('any web page may ask whether the server is awake', async () => {
    await withServer({}, async ({ server }) => {
      const answer = await fetch(`http://127.0.0.1:${server.port}/health`);
      equal(answer.status, 200);
      equal(answer.headers.get('access-control-allow-origin'), '*');
    });
  });

  test('a connected page hears a heartbeat, also outside a room', async () => {
    await withServer({ settings: { heartbeatMs: 20 } }, async ({ connect }) => {
      await connect().wait('heartbeat', 2);
    });
  });

  test('a keepalive is taken without an answer, in a room and outside', () => {
    const { test, anna, boris } = setupPhase();
    const stranger = test.connect();
    for (const player of [anna, boris, stranger]) {
      const before = player.received.length;
      player.send({ type: 'keepalive' });
      equal(player.received.length, before);
    }
  });
});

test('a server that shuts down tells the players that their room is closed', async () => {
  await withServer({}, async ({ server, connect }) => {
    const player = connect();
    await player.send(CREATE);
    await player.wait('room:created');
    await server.close();
    equal(await player.closed, 4001);
  });
});

describe('errors inside the server', () => {
  test('are answered and logged without giving the setup away', async () => {
    const pickColor = (): never => {
      throw new Error(`cannot start with ${SECRET}`);
    };
    await withServer({ pickColor }, async ({ log, connect }) => {
      const [anna, boris] = [connect(), connect()];
      await anna.send(CREATE);
      const { roomId } = await anna.wait('room:created');
      await boris.send({ type: 'room:join', roomId, playerName: 'Boris' });
      await boris.wait('room:joined');
      await anna.send({ type: 'setup:submit', setup: SECRET });
      await boris.wait('room:state', 2);
      await boris.send({ type: 'setup:submit', setup: 'RNBQKBNR' });
      equal((await boris.wait('error')).code, 'internalError');
      equal(JSON.stringify(boris.received).includes(SECRET), false);
      equal(log.join('').includes(SECRET), false);
      equal(log.join('').includes('room.ts'), true);
      equal(await boris.isServed(), true);
    });
  });

  test('in a timer are logged without giving the setup away, and the server goes on', async () => {
    const pickColor = (): never => {
      throw new Error(`cannot start with ${SECRET}`);
    };
    await withServer({ pickColor, settings: { setupMinuteMs: 30 } }, async ({ log, connect }) => {
      const [anna, boris] = [connect(), connect()];
      await anna.send({ ...CREATE, defaultSetup: SECRET });
      const { roomId } = await anna.wait('room:created');
      await boris.send({ type: 'room:join', roomId, playerName: 'Boris' });
      await boris.wait('room:joined');
      while (!log.join('').includes('room.ts')) await new Promise(resolve => setTimeout(resolve, 10));
      equal(log.join('').includes(SECRET), false);
      equal(await boris.isServed(), true);
    });
  });

  test('a game that cannot be saved still ends for both players', () => {
    const test = new TestLobby();
    test.lobby.services.archive = {
      save: () => {
        throw new Error('disk full');
      },
    };
    const players = setupPhase({ test });
    submitSetups(players);
    players.anna.send({ type: 'resign' });
    equal(players.anna.last('game:end').result, '0-1');
    equal(players.boris.last('room:state').phase, 'finished');
    equal(players.anna.received.some(({ type }) => type === 'error'), false);
    equal(test.errors.length, 1);
  });
});
