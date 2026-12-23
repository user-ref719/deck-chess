import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import type { ComputerOpponent } from '../../src/computer/computerOpponent.ts';
import { ComputerPlay } from '../../src/computer/computerPlay.ts';
import { freshMatch, isUnfinished, matchText } from '../../src/computer/savedMatch.ts';

const SILENT_OPPONENT = {
  prepare: () => {},
  stop: () => {},
  answer: () => new Promise(() => {}),
} as unknown as ComputerOpponent;

const begin = (seriesLength: 4 | null): ComputerPlay => {
  const match = freshMatch({ level: 3, seriesLength, playerName: 'Anna' });
  const surroundings = { opponent: SILENT_OPPONENT, sounds: { play: () => {} }, onchange: () => {}, random: () => 0.7 };
  return new ComputerPlay(match, surroundings, match);
};

const SETUPS = ['RNBQKBNR', 'RNBKQBNR'];

const loseGame = (play: ComputerPlay, setup = 'RNBQKBNR'): void => {
  play.submitSetup(setup);
  play.resign();
};

test('free play is only lost by a new match while a game is running', () => {
  equal(isUnfinished(undefined), false);
  const play = begin(null);
  equal(isUnfinished(play.saved), false);
  play.submitSetup('RNBQKBNR');
  equal(isUnfinished(play.saved), true);
  play.resign();
  equal(isUnfinished(play.saved), false);
});

test('a series is lost by a new match until it is decided', () => {
  const play = begin(4);
  equal(isUnfinished(play.saved), true);
  for (const setup of [...SETUPS, 'RKNBQBNR']) {
    if (play.view.game) play.startNextGame();
    equal(isUnfinished(play.saved), true);
    loseGame(play, setup);
  }
  equal(play.view.seriesEnd?.winner, 1);
  equal(isUnfinished(play.saved), false);
});

test('the offer to go on names the match', () => {
  const play = begin(4);
  equal(matchText(play.saved), 'Your match against the computer: level 3, game 1 of 4');
  loseGame(play);
  equal(matchText(play.saved), 'Your match against the computer: level 3, game 1 of 4');
  play.startNextGame();
  equal(matchText(play.saved), 'Your match against the computer: level 3, game 2 of 4');
});
