import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { ServerMessage } from '../src/protocol.ts';
import { type FakeConnection, type RoomSetup, setupPhase, submitSetups, TestLobby } from './support/fakePlayers.ts';

const SECRETS = ['BNRKQNRB', 'QKRRNNBB'];
const DEFAULT_SECRETS = ['NNRRBBKQ', 'BBNNRRQK'];

const beforeStart = (messages: ServerMessage[]): ServerMessage[] => {
  const start = messages.findIndex(({ type }) => type === 'game:start');
  return start === -1 ? messages : messages.slice(0, start);
};

/** Room ids and player tokens are random, so they differ between two otherwise equal runs. */
const comparable = (messages: ServerMessage[], random: string[]): string =>
  random.reduce((text, secret) => text.replaceAll(secret, '*'), JSON.stringify(messages));

type Way = 'submitted' | 'default' | 'changed default';

/**
 * Anna uses `secret` in every way there is before the reveal, while Boris and a stranger try
 * everything that could make the server talk. Returns all they received.
 */
const whatOthersLearn = (secret: string, how: Way, setups: RoomSetup = {}): string => {
  const players = setupPhase({ ...setups, ...(how === 'default' && { annasDefault: secret }) });
  const { test, roomId, anna, boris } = players;
  const stranger = test.connect();
  const others: FakeConnection[] = [boris, stranger];
  const annasToken = anna.last('room:created').playerToken;
  const borissToken = boris.last('room:joined').playerToken;

  if (how === 'changed default') anna.send({ type: 'setup:default', setup: secret });
  if (how === 'submitted') {
    anna.send({ type: 'setup:submit', setup: secret });
    equal(anna.refused({ type: 'setup:submit', setup: secret }), 'setupAlreadySubmitted');
  }
  anna.sendText(`{"type":"setup:submit","setup":"${secret}`);
  anna.refused({ type: 'move', uci: secret });
  test.time.advance(5000);
  anna.loseConnection();
  test.reconnect(roomId, annasToken);

  stranger.refused({ type: 'room:join', roomId, playerName: 'Eve' });
  stranger.refused({ type: 'room:reconnect', roomId, playerToken: 'guess' });
  for (const type of ['draw:offer', 'draw:accept', 'draw:claim', 'resign', 'win:claim', 'rematch:offer', 'rematch:accept'] as const) {
    boris.refused({ type });
  }
  boris.refused({ type: 'move', uci: 'e2e4' });
  boris.refused({ type: 'setup:submit', setup: 'KKKKKKKK' });
  boris.loseConnection();
  const borisAgain = test.reconnect(roomId, borissToken);
  others.push(borisAgain);
  equal(borisAgain.count('game:start'), 0);

  // The reveal itself: everything before `game:start` still has to be silent.
  borisAgain.send({ type: 'setup:submit', setup: 'RNBQKBNR' });
  if (how !== 'submitted') test.time.advance(60_000);
  equal(borisAgain.last('game:start').setups.white, secret);

  const received = others.flatMap(({ received }) => beforeStart(received));
  equal(received.length > 15, true);
  return comparable(received, [roomId, annasToken, borissToken]);
};

describe('nobody learns a setup before the reveal', () => {
  const ways = [['submitted', SECRETS], ['default', DEFAULT_SECRETS], ['changed default', DEFAULT_SECRETS]] as const;
  for (const [how, secrets] of ways) {
    test(`${how}: it is in no message`, () => {
      for (const secret of secrets) {
        const learned = whatOthersLearn(secret, how).toUpperCase();
        equal(learned.includes(secret), false);
        equal(learned.includes([...secret].reverse().join('')), false);
      }
    });

    test(`${how}: the messages are the same whatever the setup is`, () => {
      const [one, other] = secrets.map(secret => whatOthersLearn(secret, how));
      equal(one, other);
    });
  }

  test('not in the setup phase of a rematch either', () => {
    const players = setupPhase({ annasDefault: DEFAULT_SECRETS[0]! });
    const { anna, boris, test, roomId } = players;
    submitSetups(players);
    anna.send({ type: 'resign' });
    anna.send({ type: 'rematch:offer' });
    boris.send({ type: 'rematch:accept' });
    const before = boris.received.length;
    anna.send({ type: 'setup:submit', setup: SECRETS[0]! });
    boris.loseConnection();
    const again = test.reconnect(roomId, boris.last('room:joined').playerToken);
    const texts = JSON.stringify([...boris.received.slice(before), ...again.received]).toUpperCase();
    equal(texts.includes(SECRETS[0]!), false);
    equal(texts.includes(DEFAULT_SECRETS[0]!), false);
    deepEqual(again.received.map(({ type }) => type), ['room:state']);
  });

  test('both players learn both setups in the same moment', () => {
    const players = setupPhase();
    submitSetups(players, SECRETS[0], SECRETS[1]);
    const setups = { white: SECRETS[0], black: SECRETS[1] };
    deepEqual(players.anna.last('game:start').setups, setups);
    deepEqual(players.boris.last('game:start').setups, setups);
  });
});

test('nothing about a room is saved before its game is over', () => {
  const test = new TestLobby();
  submitSetups(setupPhase({ test }), SECRETS[0], SECRETS[1]);
  test.time.advance(60_000);
  deepEqual(test.savedGames, []);
  deepEqual(test.errors, []);
});

test('a player token reaches nobody but its owner', () => {
  const { test, roomId, anna, boris } = setupPhase();
  const { playerToken } = anna.last('room:created');
  anna.loseConnection();
  const again = test.reconnect(roomId, playerToken);
  submitSetups({ test, roomId, anna: again, boris });
  again.send({ type: 'resign' });
  equal(JSON.stringify(boris.received).includes(playerToken), false);
  equal(anna.last('room:created').inviteLink.includes(playerToken), false);
  equal(JSON.stringify(test.savedGames).includes(playerToken), false);
});
