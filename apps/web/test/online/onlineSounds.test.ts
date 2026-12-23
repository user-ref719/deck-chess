import { deepEqual } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseUciMove } from 'rules';
import { LiveGames } from '../../src/analysis/liveGames.ts';
import type { Clocks, GameResult, GameStart, HistoryEntry, RoomState, ServerMessage } from 'server/protocol';
import { type Entry, OnlineRoom } from '../../src/online/onlineRoom.ts';
import { PlayerMemory } from '../../src/online/playerMemory.ts';
import { FakeNetwork } from './fakeNetwork.ts';

const SECOND = 1000;
const TIME_CONTROL = { initialSeconds: 60, incrementSeconds: 3 };
const CREATE: Entry = { how: 'create', playerName: 'Anna', seriesLength: 4, timeControl: TIME_CONTROL, setupMinutes: 1 };
const RETURN: Entry = { how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } };

const clocks = (changes: Partial<Clocks> = {}): Clocks => ({
  whiteMs: 60_000, blackMs: 60_000, running: 'white', startsInMs: 0, ...changes,
});

const START: GameStart = {
  you: 'white',
  names: { white: 'Anna', black: 'Boris' },
  setups: { white: 'RNBQKBNR', black: 'RNBQKBNR' },
  startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1',
  clocks: clocks(),
};

/** Anna is player 0 and always the one who listens. */
const room = (phase: RoomState['phase'], changes: Partial<RoomState> = {}, isReady = false): ServerMessage => ({
  type: 'room:state', phase, seriesLength: 4, timeControl: TIME_CONTROL, setupMinutes: 1, you: 0, gameNumber: 1,
  players: ['Anna', 'Boris'].map(name => ({ name, connected: true, ready: isReady, winClaimInMs: null })),
  setupEndsInMs: phase === 'setup' ? 60_000 : null, nextGameInMs: null, rematchOfferedBy: null, seriesEnd: null,
  ...changes,
});

const start = (changes: Partial<GameStart> = {}): ServerMessage => ({ type: 'game:start', ...START, ...changes });
const progress = (now = clocks()) => ({ fen: '', clocks: now, drawOfferedBy: null });
const moveOk = (uci: string, now?: Clocks): ServerMessage => ({ type: 'move:ok', uci, san: '', ...progress(now) });
const sync = (moves: string[], now?: Clocks): ServerMessage => ({ type: 'game:sync', ...START, moves, ...progress(now) });

/** The messages with which the server ends a game, in its order. */
const ending = (reason: GameResult['reason'], winner: 0 | 1 | null, changes: Partial<RoomState> = {}): ServerMessage[] => {
  const game: HistoryEntry = { setups: ['RNBQKBNR', 'RNBQKBNR'], white: 0, winner, reason, pgn: '' };
  const result = winner === null ? '1/2-1/2' : winner === 0 ? '1-0' : '0-1';
  return [
    { type: 'game:end', result, reason, pgn: '', clocks: clocks({ running: null }) },
    { type: 'room:history', games: [game] },
    room('finished', changes),
  ];
};

const enter = async (entry: Entry, ...messages: ServerMessage[]) => {
  const network = new FakeNetwork();
  let played: string[] = [];
  const online = new OnlineRoom(entry, {
    network,
    memory: new PlayerMemory(undefined),
    sounds: { play: cues => void played.push(...cues.map(({ sound, at }) => (at === 0 ? sound : `${sound}@${at.toFixed(2)}`))) },
    defaultSetup: () => undefined,
    liveGames: new LiveGames(undefined, network),
    onchange: () => {},
  });
  await network.acceptNext();
  const receive = (...news: ServerMessage[]): void => {
    for (const message of news) network.socket.deliver(message);
  };
  if (entry.how === 'create') receive({ type: 'room:created', roomId: 'room1', inviteLink: '', playerToken: 'secret' });
  receive(...messages);
  return {
    network,
    online,
    receive,
    play: (uci: string): void => {
      const move = parseUciMove(uci);
      if (!move) throw new Error(`Not a move: ${uci}`);
      online.play(move);
    },
    reconnect: async (): Promise<void> => {
      network.socket.breakOff();
      await network.pass(SECOND);
      await network.acceptNext();
    },
    /** What has been played since the last question. */
    heard: (): string[] => {
      const heard = played;
      played = [];
      return heard;
    },
  };
};

const playing = async (changes: Partial<GameStart> = {}) => {
  const table = await enter(CREATE, room('waiting'), room('setup'), room('playing'), start(changes));
  table.heard();
  return table;
};

describe('what a player hears in a room', () => {
  test('the opponent enters and the setups are revealed', async () => {
    const { receive, heard } = await enter(CREATE, room('waiting'));
    receive(room('setup'));
    deepEqual(heard(), ['notify']);
    receive(room('playing'), start());
    deepEqual(heard(), ['notify']);
  });

  test('whoever joins does not hear that the other one is there', async () => {
    const { receive, heard } = await enter({ how: 'join', playerName: 'Boris', roomId: 'room1' });
    receive({ type: 'room:joined', roomId: 'room1', playerToken: 'secret' }, room('setup'));
    deepEqual(heard(), []);
  });

  test('every move once, the own one at once', async () => {
    const { receive, play, heard } = await playing();
    play('e2e4');
    deepEqual(heard(), ['move']);
    receive(moveOk('e2e4'));
    deepEqual(heard(), []);
    receive(moveOk('d7d5'));
    deepEqual(heard(), ['move']);
    play('e4d5');
    receive(moveOk('e4d5'));
    deepEqual(heard(), ['capture']);
  });

  test("only the opponent's offers", async () => {
    const { receive, heard } = await playing();
    receive({ type: 'draw:offered', by: 'white' });
    deepEqual(heard(), []);
    receive({ type: 'draw:offered', by: 'black' });
    deepEqual(heard(), ['notify']);
    receive(...ending('resignation', 0));
    heard();
    receive(room('finished', { rematchOfferedBy: 0 }));
    deepEqual(heard(), []);
    receive(room('finished'), room('finished', { rematchOfferedBy: 1 }), room('finished', { rematchOfferedBy: 1 }));
    deepEqual(heard(), ['notify']);
  });
});

describe('the result', () => {
  test('is a win, a loss or a draw for this player', async () => {
    for (const [winner, sound] of [[0, 'win'], [1, 'loss'], [null, 'draw']] as const) {
      const { receive, heard } = await playing();
      receive(...ending('timeout', winner));
      deepEqual(heard(), [sound]);
    }
  });

  test('is that of the series if the game ends it', async () => {
    const { receive, heard } = await playing();
    receive(...ending('resignation', 1, { seriesEnd: { winner: 0, reason: 'score' } }));
    deepEqual(heard(), ['win']);
  });

  test('follows the mating move, however long the confirmation takes', async () => {
    const mated = async () => {
      const table = await playing();
      table.receive(moveOk('f2f3'), moveOk('e7e5'), moveOk('g2g4'));
      table.heard();
      table.receive(moveOk('d8h4'));
      return table;
    };
    const quick = await mated();
    quick.receive(...ending('checkmate', 1));
    deepEqual(quick.heard(), ['move', 'move@0.18', 'move@0.32', 'loss@0.75']);

    const slow = await mated();
    slow.heard();
    await slow.network.pass(500);
    slow.receive(...ending('checkmate', 1));
    deepEqual(slow.heard(), ['loss@0.25']);
  });

  test('leaving the series between two games makes no sound', async () => {
    const { receive, heard } = await enter(CREATE, room('waiting'), room('setup'));
    heard();
    receive(room('finished', { seriesEnd: { winner: 0, reason: 'left' } }));
    deepEqual(heard(), []);
  });
});

describe('the end of the setup phase', () => {
  test('ticks in each of the last five seconds', async () => {
    const { network, heard } = await enter(CREATE, room('waiting'), room('setup'));
    heard();
    await network.pass(54_500);
    deepEqual(heard(), []);
    for (let second = 5; second > 0; second -= 1) {
      await network.pass(SECOND);
      deepEqual(heard(), ['move'], `${second} seconds left`);
    }
    await network.pass(5 * SECOND);
    deepEqual(heard(), []);
  });

  test('news from the room do not make a second tick twice', async () => {
    const { network, receive, heard } = await enter(CREATE, room('waiting'), room('setup', { setupEndsInMs: 5500 }));
    heard();
    await network.pass(500);
    receive(room('setup', { setupEndsInMs: 5030 }));
    await network.pass(500);
    deepEqual(heard(), ['move']);
  });

  test('is silent as soon as the player is ready, also after a reload', async () => {
    const { network, online, heard } = await enter(CREATE, room('waiting'), room('setup'));
    heard();
    await network.pass(55_500);
    deepEqual(heard(), ['move']);
    online.submitSetup('RNBQKBNR');
    await network.pass(4 * SECOND);
    deepEqual(heard(), []);

    const reloaded = await enter(RETURN, room('setup', { setupEndsInMs: 4000 }, true));
    await reloaded.network.pass(4 * SECOND);
    deepEqual(reloaded.heard(), []);
  });

  test('a phone that wakes up does not tick for the seconds it has slept through', async () => {
    const { network, heard } = await enter(CREATE, room('waiting'), room('setup'));
    heard();
    network.sleep(70 * SECOND);
    await network.pass(SECOND);
    deepEqual(heard(), []);
  });

  test('stops when the player leaves the page', async () => {
    const { network, online, heard } = await enter(CREATE, room('waiting'), room('setup'));
    heard();
    online.leave();
    await network.pass(60 * SECOND);
    deepEqual(heard(), []);
  });
});

describe('the time warning', () => {
  const WARNING = ['notify', 'notify@0.16'];

  test('comes when 20 seconds are left, once per game', async () => {
    const { network, receive, heard } = await playing({ clocks: clocks({ startsInMs: 10_000 }) });
    await network.pass(49_500);
    deepEqual(heard(), []);
    await network.pass(500);
    deepEqual(heard(), WARNING);
    receive(moveOk('e2e4', clocks({ whiteMs: 23_000, running: 'black' })), moveOk('e7e5', clocks({ whiteMs: 23_000 })));
    heard();
    await network.pass(10 * SECOND);
    deepEqual(heard(), []);
    receive(...ending('resignation', 0), room('setup'), room('playing'), start());
    heard();
    await network.pass(40 * SECOND);
    deepEqual(heard(), WARNING);
  });

  test("the opponent's time does not matter", async () => {
    const { network, heard } = await playing({ clocks: clocks({ running: 'black' }) });
    await network.pass(50 * SECOND);
    deepEqual(heard(), []);
  });

  test('comes also if only the server notices that the time has become short', async () => {
    const { receive, heard } = await playing();
    receive(moveOk('e2e4', clocks({ whiteMs: 19_800, running: 'black' })));
    deepEqual(heard(), ['move', ...WARNING]);
  });

  test('does not come for time that was short already when the page was loaded', async () => {
    const { network, heard } = await enter(RETURN, room('playing'), sync([], clocks({ whiteMs: 15_000 })));
    await network.pass(10 * SECOND);
    deepEqual(heard(), []);
  });

  test('does not come late on a phone that has slept', async () => {
    const { network, heard } = await playing();
    network.sleep(50 * SECOND);
    await network.pass(SECOND);
    deepEqual(heard(), []);
  });
});

describe('after a reload or a reconnection nothing old is heard', () => {
  test('moves, a draw offer and the reveal', async () => {
    const offered: ServerMessage = { ...sync(['e2e4', 'e7e5']), drawOfferedBy: 'black' } as ServerMessage;
    const reloaded = await enter(RETURN, { type: 'room:history', games: [] }, room('playing'), offered);
    deepEqual(reloaded.heard(), []);

    const table = await playing();
    await table.reconnect();
    table.receive({ type: 'room:history', games: [] }, room('playing'), offered);
    deepEqual(table.heard(), []);
    table.receive(moveOk('g1f3'));
    deepEqual(table.heard(), ['move']);
  });

  test('a move that got lost is sent again without a second sound', async () => {
    const { play, reconnect, receive, heard } = await playing();
    play('e2e4');
    await reconnect();
    receive(room('playing'), sync([]), moveOk('e2e4'));
    deepEqual(heard(), ['move']);
  });

  test('the result, a rematch offer and an opponent who has entered', async () => {
    const [end, history] = ending('resignation', 0) as [ServerMessage, ServerMessage];
    const table = await playing();
    await table.reconnect();
    table.receive(history, room('finished', { rematchOfferedBy: 1 }), sync([]), end);
    table.receive(room('finished', { rematchOfferedBy: 1 }));
    deepEqual(table.heard(), []);

    const waiting = await enter(CREATE, room('waiting'));
    await waiting.reconnect();
    waiting.receive({ type: 'room:history', games: [] }, room('setup'));
    deepEqual(waiting.heard(), []);
  });
});
