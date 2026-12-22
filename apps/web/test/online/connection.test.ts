import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Connection, KEEPALIVE_MS } from '../../src/online/connection.ts';
import { FakeNetwork } from './fakeNetwork.ts';

const MINUTE = 60_000;

const start = () => {
  const network = new FakeNetwork();
  const events: string[] = [];
  const connection: Connection = new Connection(network, {
    opened: () => events.push('opened'),
    received: ({ type }) => events.push(type),
    statusChanged: () => events.push(connection.status),
    ended: reason => events.push(`ended: ${reason}`),
  });
  return { network, events, connection };
};

const connected = async () => {
  const setup = start();
  setup.connection.open();
  await setup.network.acceptNext();
  setup.events.length = 0;
  return setup;
};

/** Keeps the connection alive for a while, as the real server does. */
const hearHeartbeats = async (network: FakeNetwork, ms: number): Promise<void> => {
  for (let passed = 0; passed < ms; passed += 15_000) {
    await network.pass(15_000);
    network.socket.deliver({ type: 'heartbeat' });
  }
};

describe('a sleeping server', () => {
  test('is reported as waking up, and the connection continues once it answers', async () => {
    const { network, events, connection } = start();
    network.isServerAwake = false;
    connection.open();
    await network.pass(MINUTE);
    deepEqual(events, ['waking']);
    equal(network.sockets.length, 0);

    network.isServerAwake = true;
    await network.pass(10_000);
    await network.acceptNext();
    deepEqual(events, ['waking', 'connected', 'opened']);
  });

  test('is also reported if the answer just takes long', async () => {
    const { network, events, connection } = start();
    connection.open();
    await network.pass(3000);
    deepEqual(events, ['waking']);
  });

  test('that never answers is not called sleeping forever, but asked again and again', async () => {
    const { network, events, connection } = start();
    network.isServerAwake = false;
    connection.open();
    await network.pass(4 * MINUTE);
    deepEqual(events, ['waking', 'unreachable']);
    const { questions } = network;
    await network.pass(MINUTE);
    equal(network.questions > questions, true);
  });
});

describe('a lost connection', () => {
  test('is repaired without help', async () => {
    const { network, events } = await connected();
    network.socket.breakOff();
    deepEqual(events, ['lost']);
    await network.pass(1000);
    await network.acceptNext();
    equal(network.sockets.length, 2);
    deepEqual(events, ['lost', 'connected', 'opened']);
  });

  test('is noticed when the server falls silent', async () => {
    const { network, events } = await connected();
    await hearHeartbeats(network, 5 * MINUTE);
    equal(events.includes('lost'), false);
    const silent = network.socket;
    await network.pass(41_000);
    equal(events.includes('lost'), true);
    equal(silent.isClosed, true);
    equal(network.sockets.length, 2);
  });

  test('is noticed at once when a sleeping phone wakes up', async () => {
    const { network, events, connection } = await connected();
    network.sleep(MINUTE);
    connection.check();
    await network.acceptNext();
    deepEqual(events, ['lost', 'connected', 'opened']);
  });

  test('is retried at once when the network returns', async () => {
    const { network, connection } = await connected();
    network.isServerAwake = false;
    network.socket.breakOff();
    await network.pass(MINUTE);
    network.isServerAwake = true;
    connection.check();
    await network.acceptNext();
    equal(connection.status, 'connected');
  });

  test('is given up if the server says so', async () => {
    for (const [code, reason] of [[4000, 'replaced'], [4001, 'roomClosed']] as const) {
      const { network, events } = await connected();
      network.socket.breakOff(code);
      await network.pass(5 * MINUTE);
      deepEqual(events, [`ended: ${reason}`]);
      equal(network.sockets.length, 1);
    }
  });
});

describe('keeping the server awake', () => {
  test('an open page sends a keepalive every few minutes, well within 15 minutes', async () => {
    const { network } = await connected();
    equal(KEEPALIVE_MS < 10 * MINUTE, true);
    await hearHeartbeats(network, 3 * KEEPALIVE_MS);
    deepEqual(network.socket.sentTypes(), ['keepalive', 'keepalive', 'keepalive']);
  });

  test('a page that has left the room sends nothing and asks nothing', async () => {
    const { network, connection } = await connected();
    const { questions } = network;
    connection.close();
    await network.pass(20 * MINUTE);
    connection.check();
    await network.pass(MINUTE);
    deepEqual(network.socket.sentTypes(), []);
    deepEqual([network.questions, network.sockets.length], [questions, 1]);
  });
});
