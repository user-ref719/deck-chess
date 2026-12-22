import type { HistoryEntry, RoomState } from 'server/protocol';
import type { GameSnapshot } from '../gameRecord.ts';
import { COUNTDOWN_TICK, LOW_TIME_WARNING, moveCues, NOTIFICATION, resultCues, type Sounds } from '../soundCues.ts';
import { Alarm } from './alarm.ts';
import type { Network } from './network.ts';
import type { OnlineView } from './onlineRoom.ts';
import { clockNow, LOW_TIME_MS } from './onlineText.ts';

const SECOND = 1000;
const TICKING_SECONDS = 5;
/** Two readings of the server's countdown may differ a little; one second must not tick twice for that. */
const MIN_TICK_GAP_MS = 500;
/** A sleeping phone runs its timers when it wakes up. What was due longer ago than this stays silent. */
const MAX_DELAY_MS = 1500;

export const hasSubmittedSetup = ({ submittedSetup, room }: Pick<OnlineView, 'submittedSetup' | 'room'>): boolean =>
  submittedSetup !== undefined || room?.players[room.you]?.ready === true;

/**
 * What one player of a room hears. It is told only of events that happen now, never of those that the
 * page catches up on after a reload or a reconnection.
 */
export class OnlineSounds {
  readonly #network: Pick<Network, 'now' | 'after'>;
  readonly #sounds: Sounds;
  readonly #nextTick: Alarm;
  readonly #lowTime: Alarm;
  #lastTickAt = -Infinity;
  #movedAt = -Infinity;
  /** `unknown` until the clock is first read; a clock that is low by then was low before. */
  #ownTime: 'unknown' | 'ample' | 'low' = 'unknown';

  constructor(network: Pick<Network, 'now' | 'after'>, sounds: Sounds) {
    this.#network = network;
    this.#sounds = sounds;
    this.#nextTick = new Alarm(network);
    this.#lowTime = new Alarm(network);
  }

  notify(): void {
    this.#sounds.play(NOTIFICATION);
  }

  moved(snapshot: GameSnapshot): void {
    this.#movedAt = this.#network.now();
    this.#sounds.play(moveCues(snapshot));
  }

  roomChanged(before: RoomState, after: RoomState, games: readonly HistoryEntry[]): void {
    if (before.phase === 'waiting' && after.phase === 'setup') this.notify();
    if (before.phase === 'playing' && after.phase === 'finished') {
      const secondsSinceMove = (this.#network.now() - this.#movedAt) / SECOND;
      this.#sounds.play(resultCues(games, after.seriesEnd, after.you, secondsSinceMove));
    }
    const { rematchOfferedBy } = after;
    if (rematchOfferedBy !== null && rematchOfferedBy !== after.you && before.rematchOfferedBy === null) this.notify();
  }

  /** The time warning is given once per game. */
  gameOpened(): void {
    this.#ownTime = 'unknown';
  }

  /** Sets the timers for what will happen without a message from the server. */
  show(view: OnlineView): void {
    this.stop();
    if (view.problem) return;
    this.#awaitTick(view);
    this.#watchClock(view);
  }

  stop(): void {
    this.#nextTick.cancel();
    this.#lowTime.cancel();
  }

  #awaitTick(view: OnlineView): void {
    const { room, roomReadAt } = view;
    if (room?.phase !== 'setup' || room.setupEndsInMs === null || hasSubmittedSetup(view)) return;
    const endsAt = roomReadAt + room.setupEndsInMs;
    const now = this.#network.now();
    const secondsLeft = Math.min(TICKING_SECONDS, Math.ceil((endsAt - now) / SECOND) - 1);
    if (secondsLeft < 1) return;
    const dueAt = endsAt - secondsLeft * SECOND;
    this.#nextTick.set(dueAt - now, () => {
      this.#tick(dueAt);
      this.#awaitTick(view);
    });
  }

  #tick(dueAt: number): void {
    const now = this.#network.now();
    if (now - dueAt > MAX_DELAY_MS || now - this.#lastTickAt < MIN_TICK_GAP_MS) return;
    this.#lastTickAt = now;
    this.#sounds.play(COUNTDOWN_TICK);
  }

  #watchClock(view: OnlineView): void {
    const { game } = view;
    if (!game || game.result || this.#ownTime === 'low') return;
    const { you, clocks, clocksReadAt } = game;
    const now = this.#network.now();
    const ampleMs = clockNow(clocks, clocksReadAt, you, now) - LOW_TIME_MS;
    if (ampleMs <= 0) {
      if (this.#ownTime === 'ample' && -ampleMs <= MAX_DELAY_MS) this.#sounds.play(LOW_TIME_WARNING);
      this.#ownTime = 'low';
      return;
    }
    this.#ownTime = 'ample';
    if (clocks.running !== you) return;
    const untilStartMs = Math.max(0, clocksReadAt + clocks.startsInMs - now);
    this.#lowTime.set(untilStartMs + ampleMs, () => this.#watchClock(view));
  }
}
