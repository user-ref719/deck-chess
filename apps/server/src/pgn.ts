import type { Color } from 'rules';
import type { Match, MatchEnd } from './match.ts';
import type { Result } from './protocol.ts';

export const resultOf = ({ winner }: MatchEnd): Result => {
  if (!winner) return '1/2-1/2';
  return winner === 'white' ? '1-0' : '0-1';
};

const termination = ({ reason }: MatchEnd): string => {
  if (reason === 'timeout') return 'time forfeit';
  return reason === 'abandonment' ? 'abandoned' : 'normal';
};

const tag = (name: string, value: string): string => `[${name} "${value.replace(/["\\]/g, '\\$&')}"]`;

/** Every game starts with White's first move. */
const moveText = (sans: readonly string[]): string =>
  sans.map((san, index) => (index % 2 === 0 ? `${index / 2 + 1}. ${san}` : san)).join(' ');

export const matchPgn = (match: Match, end: MatchEnd, names: Record<Color, string>, date: Date): string => {
  const result = resultOf(end);
  const { initialSeconds, incrementSeconds } = match.timeControl;
  const tags = [
    tag('Event', 'Deck Chess game'),
    tag('Site', '?'),
    tag('Date', date.toISOString().slice(0, 10).replaceAll('-', '.')),
    tag('Round', '-'),
    tag('White', names.white),
    tag('Black', names.black),
    tag('Result', result),
    tag('Variant', 'Deck Chess'),
    tag('SetUp', '1'),
    tag('FEN', match.startFen),
    tag('TimeControl', `${initialSeconds}+${incrementSeconds}`),
    tag('Termination', termination(end)),
  ];
  return `${tags.join('\n')}\n\n${[moveText(match.sans), result].filter(Boolean).join(' ')}\n`;
};
