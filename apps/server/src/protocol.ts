import type { Color, GameEnd } from 'rules';
import type { ErrorCode } from './rejection.ts';

export type { ErrorCode };

/** The messages of Section 5.2 of DESIGN.md. Colour-choice mode comes in stage 5. */
export type Mode = 'colorBlind';

export interface TimeControl {
  initialSeconds: number;
  incrementSeconds: number;
}

export type ClientMessage =
  | { type: 'room:create'; mode: Mode; timeControl: TimeControl; playerName: string; defaultSetup: string | undefined }
  | { type: 'room:join'; roomId: string; playerName: string; defaultSetup: string | undefined }
  | { type: 'room:reconnect'; roomId: string; playerToken: string }
  | { type: 'setup:default'; setup: string | undefined }
  | { type: 'setup:submit'; setup: string }
  | { type: 'move'; uci: string }
  | { type: 'draw:claim'; uci: string | undefined }
  | { type: 'keepalive' }
  | { type: 'draw:offer' | 'draw:accept' | 'resign' | 'win:claim' | 'rematch:offer' | 'rematch:accept' };

export type Phase = 'waiting' | 'setup' | 'playing' | 'finished';

/** Players are numbered in the order in which they entered the room, because colours are drawn later. */
export type PlayerNumber = 0 | 1;

export interface PlayerState {
  name: string;
  connected: boolean;
  /** Whether this player has submitted a setup; never which one. */
  ready: boolean;
  /** Only while this player is disconnected from a running game; 0 means the win can be claimed now. */
  winClaimInMs: number | null;
}

export interface RoomState {
  phase: Phase;
  mode: Mode;
  timeControl: TimeControl;
  you: PlayerNumber;
  players: PlayerState[];
  setupEndsInMs: number | null;
  rematchOfferedBy: PlayerNumber | null;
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

export type Result = '1-0' | '0-1' | '1/2-1/2';

export type EndReason = GameEnd['reason'] | 'resignation' | 'abandonment' | 'timeout' | 'agreement';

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
  | ({ type: 'game:start' } & GameStart)
  | ({ type: 'game:sync'; moves: string[] } & GameStart & GameProgress)
  | ({ type: 'move:ok'; uci: string; san: string } & GameProgress)
  | { type: 'move:rejected'; reason: ErrorCode }
  | { type: 'draw:offered'; by: Color }
  | ({ type: 'game:end' } & GameResult)
  | { type: 'heartbeat' }
  | { type: 'error'; code: ErrorCode; message: string };
