import type { Color, EndReason, PlayedGame, PlayerNumber, Result, SeriesEnd, SeriesLength } from 'rules';
import type { ErrorCode } from './rejection.ts';

/** The messages of Section 5.2 of DESIGN.md. */

export type { ErrorCode };

export interface TimeControl {
  initialSeconds: number;
  incrementSeconds: number;
}

/** How long the players can build their setups; 1 unless the creator of the room chooses more. */
export const SETUP_MINUTES = [1, 2, 5] as const;
export type SetupMinutes = (typeof SETUP_MINUTES)[number];

export interface RoomOptions {
  /** Null for free play. */
  seriesLength: SeriesLength | null;
  timeControl: TimeControl;
  setupMinutes: SetupMinutes;
}

export type ClientMessage =
  | ({ type: 'room:create'; playerName: string; defaultSetup: string | undefined } & RoomOptions)
  | { type: 'room:join'; roomId: string; playerName: string; defaultSetup: string | undefined }
  | { type: 'room:reconnect'; roomId: string; playerToken: string }
  | { type: 'setup:default'; setup: string | undefined }
  | { type: 'setup:submit'; setup: string }
  | { type: 'move'; uci: string }
  | { type: 'draw:claim'; uci: string | undefined }
  | { type: 'keepalive' | 'game:next' | 'series:leave' }
  | { type: 'draw:offer' | 'draw:accept' | 'resign' | 'win:claim' | 'rematch:offer' | 'rematch:accept' };

export type Phase = 'waiting' | 'setup' | 'playing' | 'finished';

export interface PlayerState {
  name: string;
  connected: boolean;
  /** Whether this player has submitted a setup or, after a game of a series, wants the next one. */
  ready: boolean;
  /** Only while this player is disconnected from a running game; 0 means the win can be claimed now. */
  winClaimInMs: number | null;
}

export interface RoomState extends RoomOptions {
  phase: Phase;
  /** Players are numbered in the order in which they entered the room. */
  you: PlayerNumber;
  players: PlayerState[];
  /** The current game or, in the setup phase, the coming one; the first one is 1. */
  gameNumber: number;
  setupEndsInMs: number | null;
  /** Only between two games of a series. */
  nextGameInMs: number | null;
  rematchOfferedBy: PlayerNumber | null;
  /** Null in free play and as long as the series goes on. */
  seriesEnd: SeriesEnd | null;
}

/** A finished game, with everything the players may know about it. */
export interface HistoryEntry extends PlayedGame {
  reason: EndReason;
  pgn: string;
}

export interface Clocks {
  whiteMs: number;
  blackMs: number;
  running: Color | null;
  /** More than 0 only while the players look at the revealed position. */
  startsInMs: number;
}

export interface GameStart {
  you: Color;
  names: Record<Color, string>;
  setups: Record<Color, string>;
  startFen: string;
  clocks: Clocks;
}

export interface GameProgress {
  fen: string;
  clocks: Clocks;
  drawOfferedBy: Color | null;
}

export interface GameResult {
  result: Result;
  reason: EndReason;
  pgn: string;
  clocks: Clocks;
}

export type ServerMessage =
  | { type: 'room:created'; roomId: string; inviteLink: string; playerToken: string }
  | { type: 'room:joined'; roomId: string; playerToken: string }
  | ({ type: 'room:state' } & RoomState)
  | { type: 'room:history'; games: HistoryEntry[] }
  | ({ type: 'game:start' } & GameStart)
  | ({ type: 'game:sync'; moves: string[] } & GameStart & GameProgress)
  | ({ type: 'move:ok'; uci: string; san: string } & GameProgress)
  | { type: 'move:rejected'; reason: ErrorCode }
  | { type: 'draw:offered'; by: Color }
  | ({ type: 'game:end' } & GameResult)
  | { type: 'heartbeat' }
  | { type: 'error'; code: ErrorCode; message: string };
