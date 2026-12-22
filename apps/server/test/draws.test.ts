import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { play, runningGame } from './support/fakePlayers.ts';

const KNIGHTS_OUT_AND_BACK = 'g1f3 g8f6 f3g1 f6g8';

describe('draw by agreement', () => {
  test('one player offers, the other accepts', () => {
    const { anna, boris } = runningGame();
    anna.send({ type: 'draw:offer' });
    equal(boris.last('draw:offered').by, 'white');
    equal(anna.refused({ type: 'draw:accept' }), 'noDrawOffer');
    equal(anna.refused({ type: 'draw:offer' }), 'drawAlreadyOffered');
    boris.send({ type: 'draw:accept' });
    deepEqual([anna.last('game:end').result, anna.last('game:end').reason], ['1/2-1/2', 'agreement']);
  });

  test('an offer lapses when the opponent moves instead of accepting', () => {
    const players = runningGame();
    const { anna, boris } = players;
    anna.send({ type: 'draw:offer' });
    play(players, 'e2e4');
    equal(boris.last('move:ok').drawOfferedBy, 'white');
    equal(boris.refused({ type: 'move', uci: 'e7e4' }), 'illegalMove');
    boris.send({ type: 'move', uci: 'e7e5' });
    equal(anna.last('move:ok').drawOfferedBy, null);
    equal(boris.refused({ type: 'draw:accept' }), 'noDrawOffer');
    equal(anna.count('game:end'), 0);
    anna.send({ type: 'draw:offer' });
    equal(boris.count('draw:offered'), 2);
  });

  test('two offers are an agreement', () => {
    const { anna, boris } = runningGame();
    anna.send({ type: 'draw:offer' });
    boris.send({ type: 'draw:offer' });
    equal(anna.last('game:end').reason, 'agreement');
  });
});

describe('draw claims', () => {
  test('for the position on the board, only by the player to move', () => {
    const players = runningGame();
    const { anna, boris } = players;
    equal(anna.refused({ type: 'draw:claim' }), 'noDrawToClaim');
    play(players, `${KNIGHTS_OUT_AND_BACK} ${KNIGHTS_OUT_AND_BACK}`);
    equal(boris.refused({ type: 'draw:claim' }), 'notYourTurn');
    anna.send({ type: 'draw:claim' });
    deepEqual([boris.last('game:end').result, boris.last('game:end').reason], ['1/2-1/2', 'threefoldRepetition']);
  });

  test('for the position that the next move would create, without playing it', () => {
    const players = runningGame();
    const { test, anna, boris } = players;
    play(players, `${KNIGHTS_OUT_AND_BACK} g1f3 g8f6 f3g1`);
    test.time.advance(1000);
    equal(boris.refused({ type: 'draw:claim' }), 'noDrawToClaim');
    equal(boris.refused({ type: 'draw:claim', uci: 'f6d5' }), 'noDrawToClaim');
    equal(boris.refused({ type: 'draw:claim', uci: 'f6f1' }), 'illegalMove');
    boris.send({ type: 'draw:claim', uci: 'f6g8' });
    const { reason, pgn, clocks } = anna.last('game:end');
    equal(reason, 'threefoldRepetition');
    equal(pgn.includes('4. Ng1 1/2-1/2'), true);
    // 3 moves with 3 seconds each, and no penalty for the refused claims.
    equal(clocks.blackMs, 300_000 + 3 * 3000 - 1000);
  });

  test('the fifth repetition needs no claim', () => {
    const players = runningGame();
    play(players, Array.from({ length: 4 }, () => KNIGHTS_OUT_AND_BACK).join(' '));
    equal(players.anna.last('game:end').reason, 'fivefoldRepetition');
  });
});

test('either player can resign, also when it is not their turn', () => {
  for (const [who, result] of [['anna', '0-1'], ['boris', '1-0']] as const) {
    const players = runningGame();
    players[who].send({ type: 'resign' });
    deepEqual([players.anna.last('game:end').result, players.anna.last('game:end').reason], [result, 'resignation']);
    equal(players.boris.refused({ type: 'resign' }), 'gameNotRunning');
  }
});
