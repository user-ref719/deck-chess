import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Outcome, scoreOf, type SeriesLength } from 'rules';
import { LocalPlay } from '../src/localPlay.ts';
import { SetupLibrary } from '../src/setupLibrary.ts';

const WHITE_WINS: Outcome = { reason: 'resignation', winner: 'white' };
const DRAW: Outcome = { reason: 'agreement', winner: undefined };
const SETUPS = ['KQRRBBNN', 'QKRRBBNN', 'QRKRBBNN', 'QRRKBBNN'] as const;

const begin = (seriesLength: SeriesLength | null): LocalPlay => new LocalPlay(seriesLength, new SetupLibrary(undefined), () => 1);

const playGame = (play: LocalPlay, code: string, outcome: Outcome): void => {
  play.submitSetup(code);
  play.submitSetup(code);
  play.finishGame(outcome);
};

describe('one game after the other on one device', () => {
  test('colours are drawn once and then alternate', () => {
    const play = begin(null);
    const whites = SETUPS.map(code => {
      playGame(play, code, DRAW);
      const white = play.view.game?.white;
      play.startNextGame();
      return white;
    });
    deepEqual(whites, [1, 0, 1, 0]);
  });

  test('score, number and PGNs belong to the players, not to the colours', () => {
    const play = begin(null);
    playGame(play, SETUPS[0], WHITE_WINS);
    equal(play.view.gameNumber, 1);
    play.startNextGame();
    equal(play.view.gameNumber, 2);
    playGame(play, SETUPS[0], WHITE_WINS);
    deepEqual(scoreOf(play.view.games), [1, 1]);
    const whites = play.view.games.map(({ pgn }) => /Round "(\d)"\]\n\[White "(.*?)"/.exec(pgn)?.slice(1));
    deepEqual(whites, [['1', 'Player 2'], ['2', 'Player 1']]);
  });

  test('free play has no king rule and no end', () => {
    const play = begin(null);
    for (let count = 0; count < 9; count += 1) {
      playGame(play, SETUPS[0], DRAW);
      equal(play.view.seriesEnd, undefined);
      play.startNextGame();
    }
    equal(play.view.gameNumber, 10);
  });
});

describe('a series on one device', () => {
  test('obeys the king rule, for each player alone', () => {
    const play = begin(4);
    play.submitSetup(SETUPS[0]);
    play.submitSetup(SETUPS[1]);
    play.finishGame(DRAW);
    play.startNextGame();
    throws(() => play.submitSetup(SETUPS[0]), /king rule/);
    play.submitSetup(SETUPS[1]);
    throws(() => play.submitSetup(SETUPS[1]), /king rule/);
    play.submitSetup(SETUPS[0]);
    equal(play.view.game !== undefined, true);
  });

  test('ends after the last game; the rematch is a new series', () => {
    const play = begin(4);
    SETUPS.forEach((code, index) => {
      if (index > 0) play.startNextGame();
      equal(play.view.seriesEnd, undefined);
      playGame(play, code, WHITE_WINS);
    });
    deepEqual(play.view.seriesEnd, { winner: null, reason: 'score' });
    play.startNextGame();
    deepEqual([play.view.games, play.view.gameNumber, play.view.seriesEnd], [[], 1, undefined]);
    playGame(play, SETUPS[0], DRAW);
  });

  test('can be left during a game, which is lost as well, and while building', () => {
    const playing = begin(4);
    playing.submitSetup(SETUPS[0]);
    playing.submitSetup(SETUPS[0]);
    playing.leaveSeries(0);
    deepEqual(playing.view.seriesEnd, { winner: 1, reason: 'left' });
    deepEqual(scoreOf(playing.view.games), [0, 1]);

    const building = begin(4);
    building.leaveSeries(1);
    deepEqual([building.view.seriesEnd, building.view.gameNumber], [{ winner: 0, reason: 'left' }, 1]);
    building.startNextGame();
    equal(building.view.seriesEnd, undefined);
  });
});
