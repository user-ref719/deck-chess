import type { Color, PlayerNumber } from 'rules';
import type { ServerMessage } from './protocol.ts';

/** The connection through which one player can be reached at the moment. */
export interface Client {
  send(message: ServerMessage): void;
  close(reason: CloseReason): void;
}

export type CloseReason = 'replaced' | 'roomClosed' | 'tooManyMessages';

/** One player's place in a room. It outlives the connection, so that the player can come back. */
export interface Seat {
  readonly number: PlayerNumber;
  readonly name: string;
  /** Secret: whoever knows it is this player. */
  readonly token: string;
  /** Secret until the reveal, like `setup`. */
  defaultSetup: string | undefined;
  setup: string | undefined;
  /** In the current or, during the setup phase, the coming game; undefined until the colours are drawn. */
  color: Color | undefined;
  wantsNextGame: boolean;
  client: Client | undefined;
  awaySince: number | undefined;
}
