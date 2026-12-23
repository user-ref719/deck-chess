import type { EndReason, PlayerNumber, SeriesEnd } from 'rules';
import type { HistoryEntry } from 'server/protocol';
import type { GameSnapshot } from './gameRecord.ts';

/** Which sounds belong to which event (Section 4.1 of DESIGN.md). Nothing here makes a noise. */

export const SOUND_NAMES = ['move', 'capture', 'win', 'loss', 'draw', 'notify'] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

/** One sound of a pattern: when it starts, in seconds, and how it is played. */
export interface Cue {
  sound: SoundName;
  at: number;
  rate: number;
  volume: number;
}

export interface Sounds {
  play(cues: readonly Cue[]): void;
}

const cue = (sound: SoundName, at = 0, { rate = 1, volume = 1 }: Partial<Cue> = {}): Cue => ({ sound, at, rate, volume });

export const NOTIFICATION: readonly Cue[] = [cue('notify')];
export const LOW_TIME_WARNING: readonly Cue[] = [cue('notify'), cue('notify', 0.16)];
export const COUNTDOWN_TICK: readonly Cue[] = [cue('move', 0, { volume: 0.4 })];

const CASTLING = [cue('move'), cue('move', 0.13, { rate: 0.94, volume: 0.85 })];
const checkAlert = (at: number): Cue => cue('notify', at, { rate: 1.5, volume: 0.5 });
const promotionFanfare = (delay: number): Cue[] =>
  [1.2, 1.5, 1.8].map((rate, index) => cue('notify', (index + 1) / 10 + delay, { rate, volume: 0.45 }));

/** The sounds of the move that was played last. Its notation already tells everything about it. */
export const moveCues = ({ sans, end }: Pick<GameSnapshot, 'sans' | 'end'>): readonly Cue[] => {
  const san = sans.at(-1);
  if (san === undefined) return [];
  const isCapture = san.includes('x');
  const isCheck = san.endsWith('+');
  const piece = cue(isCapture ? 'capture' : 'move');
  if (end?.reason === 'checkmate') return [piece, cue('move', 0.18, { rate: 0.6 }), cue('move', 0.32, { rate: 0.5 })];
  if (end?.reason === 'stalemate') return [piece, cue('move', 0.18, { rate: 0.7, volume: 0.7 })];
  if (san.includes('=')) return [piece, ...promotionFanfare(isCapture ? 0.1 : 0)];
  if (san.startsWith('O-O')) return isCheck ? [...CASTLING, checkAlert(0.22)] : CASTLING;
  if (isCheck) return [piece, checkAlert(isCapture ? 0.2 : 0.09)];
  return [piece];
};

/** What somebody hears who looks at an earlier position: its last move, but none of the notifications. */
export const browsingCues = (sans: readonly string[], moveCount: number): readonly Cue[] => {
  if (moveCount === 0) return [cue('move')];
  const cues = moveCues({ sans: sans.slice(0, moveCount), end: undefined });
  return cues.filter(({ sound }) => sound !== 'notify');
};

/** Seconds from the start of the move that ended the game to the result. Other endings have no move to wait for. */
const RESULT_STARTS: Partial<Record<EndReason, number>> = {
  checkmate: 0.75,
  stalemate: 0.65,
  insufficientMaterial: 0.65,
  fivefoldRepetition: 0.65,
  seventyFiveMoveRule: 0.65,
};

/** Without a listener two players share the device, and the winner's sound is for both. */
const resultSound = (winner: PlayerNumber | null, listener: PlayerNumber | undefined): SoundName => {
  if (winner === null) return 'draw';
  return listener === undefined || winner === listener ? 'win' : 'loss';
};

/** The result of the game that has just ended or, if it was the last one, of the whole series. */
export const resultCues = (
  games: readonly HistoryEntry[],
  seriesEnd: SeriesEnd | null | undefined,
  listener?: PlayerNumber,
  secondsSinceMove = 0,
): readonly Cue[] => {
  const game = games.at(-1);
  if (!game) return [];
  const { winner } = seriesEnd ?? game;
  const at = Math.max(0, (RESULT_STARTS[game.reason] ?? 0) - secondsSinceMove);
  return [cue(resultSound(winner, listener), at)];
};
