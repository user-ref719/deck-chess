import type { Color } from 'rules';
import type { EndReason } from 'server/protocol';

export interface GameOutcome {
  reason: EndReason;
  winner: Color | undefined;
}

export const COLOR_NAMES: Record<Color, string> = { white: 'White', black: 'Black' };

const END_REASONS: Record<EndReason, string> = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  insufficientMaterial: 'Insufficient material',
  threefoldRepetition: 'Threefold repetition',
  fivefoldRepetition: 'Fivefold repetition',
  fiftyMoveRule: '50-move rule',
  seventyFiveMoveRule: '75-move rule',
  resignation: 'Resignation',
  abandonment: 'The opponent left',
  timeout: 'Time out',
  agreement: 'Agreement',
};

export const turnText = (turn: Color): string => `${COLOR_NAMES[turn]} to move`;

export const scoreText = ({ winner }: GameOutcome): string => {
  if (!winner) return '½–½';
  return winner === 'white' ? '1–0' : '0–1';
};

export const endText = ({ reason, winner }: GameOutcome): string =>
  `${END_REASONS[reason]} · ${winner ? `${COLOR_NAMES[winner]} wins` : 'Draw'}`;

export interface MoveRow {
  number: number;
  white: string;
  black: string | undefined;
}

/** Every game starts with White's first move. */
export const moveRows = (sans: readonly string[]): MoveRow[] => {
  const rows: MoveRow[] = [];
  for (let index = 0; index < sans.length; index += 2) {
    rows.push({ number: index / 2 + 1, white: sans[index] ?? '', black: sans[index + 1] });
  }
  return rows;
};
