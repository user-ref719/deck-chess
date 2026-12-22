import type { Color } from 'chessops/types';
import { type Outcome, resultOf } from './outcome.ts';
import type { SeriesLength } from './series.ts';

export interface PgnGame {
  names: Readonly<Record<Color, string>>;
  startFen: string;
  sans: readonly string[];
  outcome: Outcome;
  gameNumber: number;
  seriesLength: SeriesLength | null;
  /** Null for a game without clocks. */
  timeControl: { initialSeconds: number; incrementSeconds: number } | null;
  date: Date;
}

const termination = ({ reason }: Outcome): string => {
  if (reason === 'timeout') return 'time forfeit';
  return reason === 'abandonment' ? 'abandoned' : 'normal';
};

const tag = (name: string, value: string): string => `[${name} "${value.replace(/["\\]/g, '\\$&')}"]`;

/** Every game starts with White's first move. */
const moveText = (sans: readonly string[]): string =>
  sans.map((san, index) => (index % 2 === 0 ? `${index / 2 + 1}. ${san}` : san)).join(' ');

export const gamePgn = (game: PgnGame): string => {
  const { names, seriesLength, timeControl, outcome } = game;
  const result = resultOf(outcome);
  const tags = [
    tag('Event', seriesLength === null ? 'Deck Chess free play' : `Deck Chess series of ${seriesLength} games`),
    tag('Site', '?'),
    tag('Date', game.date.toISOString().slice(0, 10).replaceAll('-', '.')),
    tag('Round', String(game.gameNumber)),
    tag('White', names.white),
    tag('Black', names.black),
    tag('Result', result),
    tag('Variant', 'Deck Chess'),
    tag('SetUp', '1'),
    tag('FEN', game.startFen),
    tag('TimeControl', timeControl ? `${timeControl.initialSeconds}+${timeControl.incrementSeconds}` : '-'),
    tag('Termination', termination(outcome)),
  ];
  return `${tags.join('\n')}\n\n${[moveText(game.sans), result].filter(Boolean).join(' ')}\n`;
};
