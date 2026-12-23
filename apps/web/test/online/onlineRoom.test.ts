import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { makeUci, parseUciMove } from 'rules';
import type { Clocks, GameStart, HistoryEntry, RoomState, ServerMessage } from 'server/protocol';
import { LiveGames } from '../../src/analysis/liveGames.ts';
import { type Entry, OnlineRoom, type OnlineView } from '../../src/online/onlineRoom.ts';
import { PlayerMemory } from '../../src/online/playerMemory.ts';
import { FakeNetwork } from './fakeNetwork.ts';

const TIME_CONTROL = { initialSeconds: 300, incrementSeconds: 3 };
const CREATE: Entry = { how: 'create', playerName: 'Anna', seriesLength: 4, timeControl: TIME_CONTROL, setupMinutes: 1 };
const JOIN: Entry = { how: 'join', playerName: 'Boris', roomId: 'room1' };
const CLOCKS: Clocks = { whiteMs: 300_000, blackMs: 300_000, running: 'white', startsInMs: 0 };

const START: GameStart = {
  you: 'white',
  names: { white: 'Anna', black: 'Boris' },
  setups: { white: 'RNBQKBNR', black: 'RNBQKBNR' },
  startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1',
  clocks: CLOCKS,
};

const roomState = (phase: RoomState['phase'], isReady = false, gameNumber = 1): ServerMessage => ({
  type: 'room:state',
  phase,
  seriesLength: 4,
  timeControl: TIME_CONTROL, setupMinutes: 1,
  you: 0,
  gameNumber,
  players: ['Anna', 'Boris'].map(name => ({ name, connected: true, ready: isReady, winClaimInMs: null })),
  setupEndsInMs: phase === 'setup' ? 60_000 : null,
  nextGameInMs: null,
  rematchOfferedBy: null,
  seriesEnd: null,
});

const sync = (moves: string[]): ServerMessage => ({ type: 'game:sync', ...START, moves, fen: '', drawOfferedBy: null });
const moveOk = (uci: string): ServerMessage => ({ type: 'move:ok', uci, san: '', fen: '', clocks: CLOCKS, drawOfferedBy: null });

const move = (uci: string) => {
  const parsed = parseUciMove(uci);
  if (!parsed) throw new Error(`Not a move: ${uci}`);
  return parsed;
};

const enter = async (entry: Entry, defaultSetup?: string) => {
  const network = new FakeNetwork();
  const memory = new PlayerMemory(undefined);
  const views: OnlineView[] = [];
  const liveGames = new LiveGames(undefined, network);
  const room = new OnlineRoom(entry, {
    network, memory, liveGames, sounds: { play: () => {} }, defaultSetup: () => defaultSetup, onchange: view => void views.push(view),
  });
  await network.acceptNext();
  const reconnect = async (): Promise<void> => {
    network.socket.breakOff();
    await network.pass(1000);
    await network.acceptNext();
  };
  return { network, memory, liveGames, room, reconnect };
};

const seated = async (defaultSetup?: string) => {
  const setup = await enter(CREATE, defaultSetup);
  setup.network.socket.deliver({
    type: 'room:created', roomId: 'room1', inviteLink: 'https://example.org/?room=room1', playerToken: 'secret',
  });
  return setup;
};

const playing = async () => {
  const setup = await seated();
  setup.network.socket.deliver(roomState('playing'));
  setup.network.socket.deliver({ type: 'game:start', ...START });
  return setup;
};

const sans = (room: OnlineRoom): readonly string[] => room.view.game?.snapshot.sans ?? [];

describe('entering a room', () => {
  test('the creator remembers the seat and the invite link', async () => {
    const { network, memory, room } = await seated('NRKBBQRN');
    deepEqual(network.socket.sent, [
      { type: 'room:create', seriesLength: 4, timeControl: TIME_CONTROL, setupMinutes: 1, playerName: 'Anna', defaultSetup: 'NRKBBQRN' },
    ]);
    const seat = { roomId: 'room1', playerToken: 'secret', inviteLink: 'https://example.org/?room=room1' };
    const { seenAt, ...remembered } = memory.seat('room1') ?? {};
    deepEqual([remembered, room.view.seat], [seat, seat]);
    equal(typeof seenAt, 'number');
  });

  test('whoever has a seat returns to it instead of joining as the opponent', async () => {
    const { network } = await enter({ how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } });
    deepEqual(network.socket.sent[0], { type: 'room:reconnect', roomId: 'room1', playerToken: 'secret' });
  });

  test('a refusal is reported and ends the connection', async () => {
    const { network, memory, room } = await enter(JOIN);
    network.socket.deliver({ type: 'error', code: 'roomFull', message: 'Full.' });
    equal(room.view.problem?.code, 'roomFull');
    equal(network.socket.isClosed, true);
    equal(memory.seat('room1'), undefined);
  });

  test('a room that is gone after a server restart is reported and forgotten', async () => {
    const { network, memory, room, reconnect } = await playing();
    await reconnect();
    network.socket.deliver({ type: 'error', code: 'roomNotFound', message: '' });
    equal(room.view.problem?.code, 'roomNotFound');
    equal(memory.seat('room1'), undefined);
    await network.pass(60_000);
    equal(network.sockets.length, 2);
  });

  test('a seat that is used in another tab is kept', async () => {
    const { network, memory, room } = await playing();
    network.socket.breakOff(4000);
    equal(room.view.problem?.code, 'replaced');
    equal(memory.seat('room1')?.playerToken, 'secret');
  });
});

describe('the setup phase', () => {
  test('a setup that got lost with the connection is sent again', async () => {
    const { network, room, reconnect } = await seated();
    network.socket.deliver(roomState('setup'));
    room.submitSetup('NRKBBQRN');
    await reconnect();
    network.socket.deliver(roomState('setup'));
    deepEqual(network.socket.sent.at(-1), { type: 'setup:submit', setup: 'NRKBBQRN' });
    equal(room.view.submittedSetup, 'NRKBBQRN');
  });

  test('a setup that arrived is not sent again, and not taken into the next round', async () => {
    const { network, room, reconnect } = await seated();
    network.socket.deliver(roomState('setup'));
    room.submitSetup('NRKBBQRN');
    await reconnect();
    network.socket.deliver(roomState('setup', true));
    equal(network.socket.sentTypes().includes('setup:submit'), false);
    network.socket.deliver(roomState('playing', true));
    network.socket.deliver(roomState('setup'));
    equal(room.view.submittedSetup, undefined);
  });

  test('a setup is not sent for a later game either, after a long absence', async () => {
    const { network, room, reconnect } = await seated();
    network.socket.deliver(roomState('setup'));
    room.submitSetup('NRKBBQRN');
    await reconnect();
    network.socket.deliver(roomState('setup', false, 3));
    equal(network.socket.sentTypes().includes('setup:submit'), false);
    equal(room.view.submittedSetup, undefined);
  });

  test('after a refusal by the server the player can choose another setup', async () => {
    const { network, room } = await seated();
    network.socket.deliver(roomState('setup'));
    room.submitSetup('NRKBBQRN');
    network.socket.deliver({ type: 'error', code: 'kingFileUsed', message: '' });
    deepEqual([room.view.submittedSetup, room.view.problem], [undefined, undefined]);
  });
});

describe('several games in one room', () => {
  const GAME: HistoryEntry = {
    setups: ['RNBQKBNR', 'NRKBBQRN'], white: 0, winner: 1, reason: 'resignation', pgn: 'the PGN',
  };

  test('the finished games are known after a reload', async () => {
    const { network, room } = await enter({ how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } });
    network.socket.deliver({ type: 'room:history', games: [GAME] });
    network.socket.deliver(roomState('setup', false, 2));
    deepEqual(room.view.games, [GAME]);
  });

  test('the players can ask for the next game and leave the series', async () => {
    const { network, room } = await playing();
    room.request('game:next');
    room.request('series:leave');
    deepEqual(network.socket.sentTypes().slice(-2), ['game:next', 'series:leave']);
  });
});

describe('the game', () => {
  test("the player's move is shown at once; the server's confirmation does not redraw it", async () => {
    const { network, room } = await playing();
    room.play(move('e2e4'));
    deepEqual(network.socket.sent.at(-1), { type: 'move', uci: 'e2e4' });
    deepEqual(sans(room), ['e4']);
    const shown = room.view.game?.snapshot;
    network.socket.deliver(moveOk('e2e4'));
    equal(room.view.game?.snapshot === shown, true);
    network.socket.deliver(moveOk('e7e5'));
    deepEqual(sans(room), ['e4', 'e5']);
  });

  test('a refused move is taken back', async () => {
    const { network, room } = await playing();
    room.play(move('e2e4'));
    network.socket.deliver({ type: 'move:rejected', reason: 'clockNotStarted' });
    deepEqual(sans(room), []);
    equal(room.view.game?.snapshot.legalMoves.length, 20);
  });

  test('a move that got lost with the connection is sent again', async () => {
    const { network, room, reconnect } = await playing();
    room.play(move('e2e4'));
    await reconnect();
    network.socket.deliver(roomState('playing'));
    network.socket.deliver(sync([]));
    deepEqual(network.socket.sent.at(-1), { type: 'move', uci: 'e2e4' });
    deepEqual(sans(room), ['e4']);
  });

  test('a move that arrived is not sent again, and the answer is caught up on', async () => {
    const { network, room, reconnect } = await playing();
    room.play(move('e2e4'));
    await reconnect();
    network.socket.deliver(roomState('playing'));
    network.socket.deliver(sync(['e2e4', 'c7c5']));
    equal(network.socket.sentTypes().includes('move'), false);
    deepEqual(sans(room), ['e4', 'c5']);
  });

  test('only a page that was there at the reveal shows it', async () => {
    const { room, network, reconnect } = await playing();
    const revealedAt = room.view.game?.revealedAt;
    equal(revealedAt, network.now());
    await reconnect();
    network.socket.deliver(sync([]));
    equal(room.view.game?.revealedAt, revealedAt);
    const reloaded = await enter({ how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } });
    reloaded.network.socket.deliver(roomState('playing'));
    reloaded.network.socket.deliver(sync([]));
    equal(reloaded.room.view.game?.snapshot.sans.length, 0);
    equal(reloaded.room.view.game?.revealedAt, undefined);
  });

  test('the whole game is there again after a reload', async () => {
    const { network, room } = await enter({ how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } });
    network.socket.deliver(roomState('playing'));
    network.socket.deliver(sync(['e2e4', 'e7e5', 'g1f3']));
    deepEqual(sans(room), ['e4', 'e5', 'Nf3']);
    deepEqual(room.view.game?.snapshot.legalMoves.length, 29);
  });

  test('the result stays on the screen when the room is closed afterwards', async () => {
    const { network, room } = await playing();
    network.socket.deliver({ type: 'game:end', result: '0-1', reason: 'resignation', pgn: 'the PGN', clocks: CLOCKS });
    network.socket.breakOff(4001);
    equal(room.view.problem?.code, 'roomClosed');
    equal(room.view.game?.result?.pgn, 'the PGN');
  });

  test('a claim can name the next move', async () => {
    const { network, room } = await playing();
    room.claimDraw(move('g1f3'));
    deepEqual(network.socket.sent.at(-1), { type: 'draw:claim', uci: makeUci(move('g1f3')) });
  });
});

describe('the chess engine stays off during a game', () => {
  const end: ServerMessage = { type: 'game:end', result: '0-1', reason: 'resignation', pgn: 'the PGN', clocks: CLOCKS };

  test('from the reveal to the result', async () => {
    const { network, liveGames } = await seated();
    network.socket.deliver(roomState('setup'));
    equal(liveGames.isGameRunning, false);
    network.socket.deliver({ type: 'game:start', ...START, clocks: { ...CLOCKS, startsInMs: 10_000 } });
    equal(liveGames.runningRoom, 'room1');
    network.socket.deliver(moveOk('e2e4'));
    equal(liveGames.isGameRunning, true);
    network.socket.deliver(end);
    equal(liveGames.isGameRunning, false);
  });

  test('also while the connection is lost, until the clocks must have run out', async () => {
    const { network, liveGames, reconnect } = await playing();
    await reconnect();
    equal(liveGames.isGameRunning, true);
    network.socket.breakOff();
    await network.pass(9 * 60_000);
    equal(liveGames.isGameRunning, true);
    await network.pass(2 * 60_000);
    equal(liveGames.isGameRunning, false);
  });

  test('a reload does not end it, but the news that the room is gone does', async () => {
    const { network, liveGames } = await enter({ how: 'return', seat: { roomId: 'room1', playerToken: 'secret' } });
    liveGames.note('room1', network.now() + 60_000);
    network.socket.deliver({ type: 'heartbeat' });
    equal(liveGames.isGameRunning, true);
    network.socket.deliver({ type: 'error', code: 'roomNotFound', message: '' });
    equal(liveGames.isGameRunning, false);
  });
});
