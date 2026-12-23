import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CLASSICAL_SETUP, isValidSetupCode } from 'rules';
import { LocalPlay } from '../src/localPlay.ts';
import { EMPTY_DRAFT, keepPieces, placePiece, pocketSlots, swapSquares } from '../src/setupDraft.ts';
import { SetupLibrary } from '../src/setupLibrary.ts';

const placeAll = (letters: string): string =>
  [...letters].reduce((draft, letter, file) => placePiece(draft, letter, file), EMPTY_DRAFT);

const takeBack = (draft: string, taken: number): string => keepPieces(draft, file => file !== taken);

const pocket = (draft: string): string => pocketSlots(draft).map(letter => letter ?? '.').join('');

describe('building a setup', () => {
  test('a placed piece leaves its place in the pocket and comes back when taken off', () => {
    equal(pocket(EMPTY_DRAFT), 'KQRRBBNN');
    const withRook = placePiece(EMPTY_DRAFT, 'R', 3);
    equal(pocket(withRook), 'KQ.RBBNN');
    equal(pocket(takeBack(withRook, 3)), 'KQRRBBNN');
    equal(pocket(CLASSICAL_SETUP), '........');
  });

  test('a piece placed on another one sends it back to the pocket', () => {
    equal(pocket(placePiece(placePiece(EMPTY_DRAFT, 'Q', 0), 'K', 0)), '.QRRBBNN');
  });

  test('placed pieces move to empty squares and swap with each other', () => {
    const draft = placePiece(placePiece(EMPTY_DRAFT, 'Q', 0), 'K', 7);
    equal(swapSquares(draft, 0, 4), '1111Q11K');
    equal(swapSquares(draft, 0, 7), 'K111111Q');
    equal(swapSquares(draft, 7, 0), 'K111111Q');
  });

  test('only a complete draft is a setup code', () => {
    equal(isValidSetupCode(EMPTY_DRAFT), false);
    equal(isValidSetupCode(placeAll('NRKBBQR')), false);
    equal(isValidSetupCode(placeAll('NRKBBQRN')), true);
  });
});

test('setups built piece by piece give the correct starting FEN', () => {
  const play = new LocalPlay(null, new SetupLibrary(undefined), () => 0);
  const white = swapSquares(placeAll('BKNNQRBR'), 5, 6);
  const black = placePiece(takeBack(placePiece(placeAll('NRKBBQR'), 'N', 7), 7), 'N', 7);
  play.submitSetup(white);
  play.submitSetup(black);
  equal(
    play.view.game?.snapshot.position.toFen(),
    // White castles only with g1 and h1; Black's rook on b8 is too close to the king on c8.
    'nrkbbqrn/pppppppp/8/8/8/8/PPPPPPPP/BKNNQBRR w HGg - 0 1',
  );
  deepEqual([white, black], ['BKNNQBRR', 'NRKBBQRN']);
});
