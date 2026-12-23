export interface Settings {
  /** How long each of the minutes lasts that the players have to build; only tests make them shorter. */
  setupMinuteMs: number;
  /** Time to look at the position between the reveal and the start of White's clock. */
  lookMs: number;
  /** How long the players of a series can look at the result before the next setup phase starts. */
  nextGameMs: number;
  /** How long a player must be disconnected before the opponent may claim the win. */
  winClaimMs: number;
  /** How long a room without a running game survives after the last player has left. */
  emptyRoomMs: number;
  /** How long a finished room survives even if players stay in it. */
  finishedRoomMs: number;
  roomSweepMs: number;
  maxRooms: number;
  /** A connection that does not answer a ping within this time counts as lost. */
  heartbeatMs: number;
  maxMessageBytes: number;
  /** Messages one connection may send at once, and how fast that allowance refills. */
  messageBurst: number;
  messagesPerSecond: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const DEFAULT_SETTINGS: Settings = {
  setupMinuteMs: MINUTE,
  lookMs: 10 * SECOND,
  nextGameMs: 30 * SECOND,
  winClaimMs: 60 * SECOND,
  emptyRoomMs: 30 * MINUTE,
  finishedRoomMs: 120 * MINUTE,
  roomSweepMs: MINUTE,
  maxRooms: 1000,
  heartbeatMs: 15 * SECOND,
  maxMessageBytes: 2048,
  messageBurst: 30,
  messagesPerSecond: 10,
};
