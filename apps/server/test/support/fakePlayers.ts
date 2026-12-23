import { equal } from 'node:assert/strict';
import type { Color, SeriesLength } from 'rules';
import type { FinishedGame } from '../../src/gameArchive.ts';
import { Lobby } from '../../src/lobby.ts';
import type { ClientMessage, ServerMessage, SetupMinutes, TimeControl } from '../../src/protocol.ts';
import type { CloseReason } from '../../src/seat.ts';
import { Session } from '../../src/session.ts';
import { DEFAULT_SETTINGS, type Settings } from '../../src/settings.ts';
import { FakeTime } from './fakeTime.ts';

export type MessageOf<Type extends ServerMessage['type']> = Extract<ServerMessage, { type: Type }>;

export const lastOf = <Type extends ServerMessage['type']>(messages: ServerMessage[], type: Type): MessageOf<Type> => {
  const found = messages.findLast((message): message is MessageOf<Type> => message.type === type);
  if (!found) throw new Error(`No ${type} among: ${messages.map(message => message.type).join(', ')}`);
  return found;
};

/** A connection without a network that keeps everything the server sent to it. */
export class FakeConnection {
  readonly received: ServerMessage[] = [];
  closedBecause: CloseReason | undefined;
  readonly #session: Session;

  constructor(lobby: Lobby) {
    this.#session = new Session(lobby, {
      send: text => void this.received.push(JSON.parse(text)),
      close: reason => {
        this.closedBecause = reason;
      },
    });
  }

  sendText(text: string): void {
    this.#session.receive(text);
  }

  send(message: Partial<ClientMessage>): void {
    this.sendText(JSON.stringify(message));
  }

  /** Sends a message that the server must refuse, and returns the error code. */
  refused(message: Partial<ClientMessage>): string {
    const before = this.received.length;
    this.send(message);
    const answer = this.received.slice(before).find(({ type }) => type === 'error' || type === 'move:rejected');
    if (answer?.type === 'error') return answer.code;
    return answer?.type === 'move:rejected' ? answer.reason : 'accepted';
  }

  loseConnection(): void {
    this.#session.disconnected();
  }

  last<Type extends ServerMessage['type']>(type: Type): MessageOf<Type> {
    return lastOf(this.received, type);
  }

  count(type: ServerMessage['type']): number {
    return this.received.filter(message => message.type === type).length;
  }
}

export const BLITZ: TimeControl = { initialSeconds: 300, incrementSeconds: 3 };

export class TestLobby {
  readonly time = new FakeTime();
  readonly savedGames: FinishedGame[] = [];
  readonly errors: unknown[] = [];
  readonly lobby: Lobby;
  firstPlayerColor: Color = 'white';

  constructor(settings: Partial<Settings> = {}) {
    this.lobby = new Lobby({
      time: this.time,
      settings: { ...DEFAULT_SETTINGS, messageBurst: 1000, ...settings },
      archive: { save: game => void this.savedGames.push(game) },
      pickColor: () => this.firstPlayerColor,
      inviteLink: roomId => `https://example.org/?room=${roomId}`,
      reportError: error => void this.errors.push(error),
    });
  }

  connect(): FakeConnection {
    return new FakeConnection(this.lobby);
  }

  reconnect(roomId: string, playerToken: string): FakeConnection {
    const connection = this.connect();
    connection.send({ type: 'room:reconnect', roomId, playerToken });
    return connection;
  }
}

export interface TwoPlayers {
  test: TestLobby;
  roomId: string;
  /** Plays White, unless the test sets `firstPlayerColor`. */
  anna: FakeConnection;
  boris: FakeConnection;
}

export interface RoomSetup {
  test?: TestLobby;
  timeControl?: TimeControl;
  setupMinutes?: SetupMinutes;
  /** Free play, unless the test wants a series. */
  seriesLength?: SeriesLength | null;
  annasDefault?: string;
  borissDefault?: string;
}

export const setupPhase = ({
  test = new TestLobby(), timeControl = BLITZ, setupMinutes = 1, seriesLength = null, annasDefault, borissDefault,
}: RoomSetup = {}): TwoPlayers => {
  const anna = test.connect();
  anna.send({ type: 'room:create', seriesLength, timeControl, setupMinutes, playerName: 'Anna', defaultSetup: annasDefault });
  const { roomId } = anna.last('room:created');
  const boris = test.connect();
  boris.send({ type: 'room:join', roomId, playerName: 'Boris', defaultSetup: borissDefault });
  return { test, roomId, anna, boris };
};

export const submitSetups = ({ anna, boris }: TwoPlayers, annas = 'RNBQKBNR', boriss = 'RNBQKBNR'): void => {
  anna.send({ type: 'setup:submit', setup: annas });
  boris.send({ type: 'setup:submit', setup: boriss });
};

/** A game whose clocks have just started, with both players connected. */
export const runningGame = (options: RoomSetup = {}): TwoPlayers => {
  const players = setupPhase(options);
  submitSetups(players);
  players.test.time.advance(DEFAULT_SETTINGS.lookMs);
  return players;
};

/** Plays the moves alternately, starting with Anna. */
export const play = ({ anna, boris }: TwoPlayers, moves: string): void => {
  moves.split(' ').forEach((uci, index) => {
    const player = index % 2 === 0 ? anna : boris;
    player.send({ type: 'move', uci });
    equal(player.last('move:ok').uci, uci);
  });
};
