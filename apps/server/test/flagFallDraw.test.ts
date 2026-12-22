import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { type Color, makeUci, type NormalMove, Position } from 'rules';
import { seededRandom } from '../../../packages/rules/test/support/random.ts';
import { Match, opponentOf } from '../src/match.ts';

const SETUPS = { white: 'RNBQKBNR', black: 'RNBQKBNR' };
const HOUR = { initialSeconds: 3600, incrementSeconds: 0 };
const MAX_MOVES = 400;

const materialOf = (position: Position, color: Color): number => {
  const [board = ''] = position.toFen().split(' ');
  return (board.match(color === 'white' ? /[QRBNP]/g : /[qrbnp]/g) ?? []).length;
};

/** A game in which `victim` loses all pieces and then is to wait while the opponent thinks, or the other way round. */
const playUntilLoneKing = (victim: Color, thinker: Color): Match => {
  for (let seed = 1; seed < 500; seed += 1) {
    const random = seededRandom(seed);
    const match = new Match(SETUPS, HOUR, 0);
    let position = Position.fromSetups(SETUPS.white, SETUPS.black);
    for (let count = 0; count < MAX_MOVES && !match.end; count += 1) {
      if (materialOf(position, victim) === 0 && position.turn === thinker) return match;
      const hunter = opponentOf(victim);
      const hunterMaterial = materialOf(position, hunter);
      const victimMaterial = materialOf(position, victim);
      const isWanted = (move: NormalMove): boolean => {
        const after = position.play(move);
        if (after.end()) return false;
        return position.turn === victim
          ? materialOf(after, hunter) === hunterMaterial
          : materialOf(after, victim) < victimMaterial;
      };
      const moves = position.legalMoves();
      const wanted = moves.filter(isWanted);
      const move = random.pick(wanted.length > 0 ? wanted : moves);
      match.play(position.turn, makeUci(move), 0);
      position = position.play(move);
    }
  }
  throw new Error('No suitable game found');
};

test('a flag fall is a draw if the opponent has only the king left', () => {
  const match = playUntilLoneKing('white', 'black');
  equal(match.end, undefined);
  match.checkFlag(3_600_000);
  deepEqual(match.end, { reason: 'timeout', winner: undefined });
});

test('a player with only the king left still loses on time', () => {
  const match = playUntilLoneKing('white', 'white');
  match.checkFlag(3_600_000);
  deepEqual(match.end, { reason: 'timeout', winner: 'black' });
});
