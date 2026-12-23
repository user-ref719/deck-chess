import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { CLASSICAL_SETUP, type NormalMove, parseUciMove, Position } from 'rules';
import { moveListParts, type Node, sansOf, Variations } from '../../src/analysis/variations.ts';

const START = Position.fromSetups(CLASSICAL_SETUP, CLASSICAL_SETUP);

const uci = (text: string): NormalMove => {
  const move = parseUciMove(text);
  if (!move) throw new Error(`Not a move: ${text}`);
  return move;
};

const played = (...moves: string[]): Variations => new Variations(START, moves.map(uci));

const listOf = ({ view }: Variations): string =>
  moveListParts(view.start)
    .map(part => (part.kind === 'move' ? part.number + part.san : part.kind === 'open' ? '(' : ')'))
    .join(' ');

const shownSan = ({ view }: Variations): string | undefined => view.line[view.shown]?.arrival?.san;

const nodeOf = ({ view }: Variations, san: string): Node => {
  const part = moveListParts(view.start).find(part => part.kind === 'move' && part.san === san);
  if (part?.kind !== 'move') throw new Error(`${san} has not been played`);
  return part.node;
};

test('a game can be browsed', () => {
  const board = played('e2e4', 'e7e5', 'g1f3');
  equal(shownSan(board), 'Nf3');
  board.goTo(2);
  equal(shownSan(board), 'e5');
  board.goTo(0);
  equal(shownSan(board), undefined);
  board.goTo(3);
  equal(shownSan(board), 'Nf3');
  equal(listOf(board), '1.e4 e5 2.Nf3');
  equal(new Variations(START, [uci('e2e4')], 0).view.shown, 0);
  equal(new Variations(START, [uci('e2e4')], 9).view.shown, 1);
});

test('another move starts a variation, and nothing is lost', () => {
  const board = played('e2e4', 'e7e5', 'g1f3', 'b8c6');
  board.goTo(1);
  board.play(uci('c7c5'));
  board.play(uci('g1f3'));
  equal(listOf(board), '1.e4 e5 ( 1…c5 2.Nf3 ) 2.Nf3 Nc6');
  deepEqual(sansOf(board.view.line), ['e4', 'c5', 'Nf3']);
  board.show(nodeOf(board, 'e5'));
  deepEqual(sansOf(board.view.line), ['e4', 'e5', 'Nf3', 'Nc6']);
  equal(board.view.shown, 2);
});

test('a move that has been played already is found again', () => {
  const board = played('e2e4', 'e7e5');
  board.goTo(0);
  board.play(uci('e2e4'));
  equal(listOf(board), '1.e4 e5');
  deepEqual(sansOf(board.view.line), ['e4', 'e5']);
  equal(board.view.shown, 1);
});

test('variations of variations, also from the first move', () => {
  const board = played('e2e4', 'e7e5');
  board.goTo(0);
  board.play(uci('d2d4'));
  board.play(uci('d7d5'));
  board.goTo(1);
  board.play(uci('g8f6'));
  board.play(uci('c2c4'));
  equal(listOf(board), '1.e4 ( 1.d4 d5 ( 1…Nf6 2.c4 ) ) 1…e5');
});

test('the numbers go on from those of the starting position', () => {
  const start = Position.fromFen('4k3/8/8/8/8/8/4P3/4K2R b H - 3 40');
  const board = new Variations(start, [uci('e8e7'), uci('e1h1')]);
  equal(listOf(board), '40…Ke7 41.O-O');
  // Castling is shown on the square where the king arrives.
  deepEqual(board.view.line.at(-1)?.lastMove, ['e1', 'g1']);
});

test('a very long game is no problem', () => {
  const roundTrip = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  const board = played(...Array.from({ length: 3000 }, () => roundTrip).flat());
  equal(moveListParts(board.view.start).length, 12_000);
});
