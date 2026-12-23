import type { FairyStockfish, SearchLimits } from 'engine';
import { type Color, Game, makeUci, type NormalMove, Position } from 'rules';
import { type Evaluation, withOutput } from '../../../src/analysis/evaluation.ts';
import { chooseComputerSetup } from '../../../src/computer/computerSetups.ts';
import { type Level, STRENGTHS } from '../../../src/computer/levels.ts';
import { chooseMove } from '../../../src/computer/moveChoice.ts';
import { beginnerMove } from './beginner.ts';
import { seeded } from './random.ts';

/** Lets two levels play against each other with the real engine, so that their strength can be measured. */

export type Contestant = Level | 'beginner';

export interface MatchResult {
  wins: number;
  draws: number;
  losses: number;
}

/** Level 5 has only a time limit on the site. This is about what a slow phone manages in it. */
const NODES_ON_SLOW_PHONE = 200_000;
const MAX_HALFMOVES = 300;

const limitsOf = (level: Level): SearchLimits => (level === 5 ? { nodes: NODES_ON_SLOW_PHONE } : STRENGTHS[level].limits);

export const pointsShare = ({ wins, draws, losses }: MatchResult): number => (wins + draws / 2) / (wins + draws + losses);

/** The result from the point of view of `first`, who has White in every other game. */
export const playMatch = async (
  engine: FairyStockfish,
  [first, second]: readonly [Contestant, Contestant],
  gameCount: number,
  seed: number,
): Promise<MatchResult> => {
  const random = seeded(seed);

  const setupOf = (contestant: Contestant): string =>
    chooseComputerSetup({ level: contestant === 'beginner' ? 1 : contestant, seriesLength: null, games: [] }, random);

  const moveOf = async (contestant: Contestant, position: Position, startFen: string, moves: string[]): Promise<NormalMove> => {
    if (contestant === 'beginner') return beginnerMove(position, random);
    const strength = STRENGTHS[contestant];
    let evaluation: Evaluation | undefined;
    engine.setPosition(startFen, moves);
    await engine.search(strength.lineCount, limitsOf(contestant), text => {
      evaluation = withOutput(evaluation, text, position.turn);
    });
    if (!evaluation) throw new Error('The engine has said nothing');
    return chooseMove(position, evaluation, strength, random).move;
  };

  const winnerOf = async (contestants: Record<Color, Contestant>): Promise<Color | undefined> => {
    const start = Position.fromSetups(setupOf(contestants.white), setupOf(contestants.black));
    const game = new Game(start);
    const moves: string[] = [];
    while (!game.end() && !game.claimableDraw(game.position.turn) && moves.length < MAX_HALFMOVES) {
      const move = await moveOf(contestants[game.position.turn], game.position, start.toFen(), moves);
      moves.push(makeUci(move));
      game.play(move);
    }
    return game.end()?.winner;
  };

  const result: MatchResult = { wins: 0, draws: 0, losses: 0 };
  for (let index = 0; index < gameCount; index += 1) {
    const own: Color = index % 2 === 0 ? 'white' : 'black';
    const winner = await winnerOf(own === 'white' ? { white: first, black: second } : { white: second, black: first });
    result[winner === undefined ? 'draws' : winner === own ? 'wins' : 'losses'] += 1;
  }
  return result;
};
