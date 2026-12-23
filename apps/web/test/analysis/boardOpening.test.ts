import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { makeUci } from 'rules';
import { boardQuery, readBoardQuery } from '../../src/analysis/boardAddress.ts';
import { type Opening, openSetups, openText } from '../../src/analysis/boardOpening.ts';

const startOf = (opening: Opening): string => ('start' in opening ? opening.start.toFen() : opening.problem);

const CASTLING_FEN = 'nrkbbqrn/pppppppp/8/8/8/8/PPPPPPPP/BKNNQBRR w HGg - 0 1';

test('two setup codes make a starting position; otherwise the wrong one is named', () => {
  equal(startOf(openSetups('bknnqbrr', ' NRKBBQRN ')), CASTLING_FEN);
  equal(/^White’s setup/.test(startOf(openSetups('RNBQQBNR', 'RNBQKBNR'))), true);
  equal(/^Black’s setup/.test(startOf(openSetups('RNBQKBNR', ''))), true);
});

test('a FEN is recognised, a PGN is read with its moves', () => {
  equal(startOf(openText(`  ${CASTLING_FEN}\n`)), CASTLING_FEN);
  equal(startOf(openText('4k3/8/8/8/8/8/8/4K3')), '4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  const game = openText(`[FEN "${CASTLING_FEN}"]\n\n1. e4 e5 (1... d5 2. exd5) 2. d4 *`);
  deepEqual('moves' in game && game.moves.map(makeUci), ['e2e4', 'e7e5', 'd2d4']);
});

test('what cannot be read gets an explanation', () => {
  const problems = ['8/8/8/8/8/8/8/8 w - - 0 1', 'hello', '', '1. e4 e5 2. Ke3', '[FEN "nonsense"]\n\n1. e4'].map(
    text => startOf(openText(text)),
  );
  deepEqual(problems, [
    'This position is not possible in a game, so it cannot be analysed.',
    'This is neither a FEN nor a PGN with moves.',
    'This is neither a FEN nor a PGN with moves.',
    'The move “Ke3” in this PGN is not possible.',
    'The starting position in this PGN (FEN) is not possible.',
  ]);
});

test('a link leads back to the same board', () => {
  const board = { startFen: CASTLING_FEN, moves: ['e2e4', 'e7e5', 'd2d4'], shown: 1, side: 'black' } as const;
  const query = boardQuery(board);
  equal(query, `?analysis=${CASTLING_FEN.replaceAll(' ', '_')}&moves=e2e4.e7e5.d2d4&at=1&side=black`);
  equal(new URL(query, 'https://example.org/').search, query);
  const read = readBoardQuery(query);
  deepEqual(
    read && { startFen: read.start.toFen(), moves: read.moves.map(makeUci), shown: read.shown, side: read.side },
    board,
  );
  const short = readBoardQuery(boardQuery({ startFen: CASTLING_FEN, moves: [], shown: 0, side: 'white' }));
  deepEqual([short?.moves, short?.shown, short?.side], [[], 0, 'white']);
});

test('a damaged link is recognised', () => {
  const fen = CASTLING_FEN.replaceAll(' ', '_');
  for (const query of ['?analysis=', '?analysis=oops', `?analysis=${fen}&moves=e2e5`, `?analysis=${fen}&moves=zz`, `?analysis=${fen}&at=x`]) {
    equal(readBoardQuery(query), undefined, query);
  }
});
