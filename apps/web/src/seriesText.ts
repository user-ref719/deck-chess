import { FILES, otherPlayer, type PlayerNumber, type SeriesEnd, type SeriesLength } from 'rules';

export type PlayerNames = readonly [string, string];

type Score = readonly [number, number];

export const pointsText = (points: number): string => {
  const whole = Math.floor(points);
  if (points === whole) return String(whole);
  return whole === 0 ? '½' : `${whole}½`;
};

export const formatText = (seriesLength: SeriesLength | null): string =>
  seriesLength === null ? 'Free play' : `Series of ${seriesLength} games`;

export const gameNumberText = (gameNumber: number, seriesLength: SeriesLength | null): string =>
  seriesLength === null ? `Game ${gameNumber}` : `Game ${gameNumber} of ${seriesLength}`;

const LETTERS = 'abcdefgh';

/** "the d-file", "the d- and e-files", "the a-, d- and e-files" */
export const filesText = (files: readonly number[]): string => {
  const letters = files.map(file => LETTERS.charAt(file));
  if (letters.length <= 1) return `the ${letters.join('')}-file`;
  return `the ${letters.slice(0, -1).join('-, ')}- and ${letters.slice(-1).join('')}-files`;
};

/** Why some files are closed to the own king. Undefined if none is. */
export const kingRuleText = (barredFiles: readonly number[]): string | undefined => {
  if (barredFiles.length === 0) return undefined;
  const open = FILES.filter(file => !barredFiles.includes(file));
  if (open.length === 1) {
    return `Your king can only start on ${filesText(open)}: in this series it has already started on all the others.`;
  }
  return `In this series your king has already started on ${filesText(barredFiles)}, so it cannot start there again.`;
};

/** "a", "a or g", "a, b or g" */
const orText = (files: readonly number[]): string => {
  const letters = files.map(file => LETTERS.charAt(file));
  return letters.length <= 1 ? letters.join('') : `${letters.slice(0, -1).join(', ')} or ${letters.at(-1)}`;
};

export const KING_RULE = 'Within a series, a player’s king may not start twice on the same file.';

/** What the king rule means for somebody, "You" or a name. Undefined if it closes no file. */
export const closedFilesText = (who: string, barredFiles: readonly number[]): string | undefined => {
  if (barredFiles.length === 0) return undefined;
  const open = FILES.filter(file => !barredFiles.includes(file));
  const what = who === 'You' ? 'use' : 'put the king on';
  if (open.length === 1) return `${who} can only ${what} ${orText(open)} now.`;
  return `${who} can’t ${what} ${orText(barredFiles)} again.`;
};

export const seriesEndText = ({ winner, reason }: SeriesEnd, names: PlayerNames, score: Score): string => {
  if (winner === null) return `The series is drawn ${pointsText(score[0])} – ${pointsText(score[1])}.`;
  const loser: PlayerNumber = otherPlayer(winner);
  if (reason === 'left') return `${names[loser]} has left the series. ${names[winner]} wins it.`;
  return `${names[winner]} wins the series ${pointsText(score[winner])} – ${pointsText(score[loser])}.`;
};

/** An empty line separates the games, as PGN files with several games want it. */
export const allPgns = (games: readonly { pgn: string }[]): string => games.map(({ pgn }) => pgn).join('\n');
