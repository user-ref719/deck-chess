import { deepEqual, equal, throws } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Color, kingFile, makeUci, type NormalMove, parseUciMove, scoreOf } from 'rules';
import { ComputerMemory } from '../../src/computer/computerMemory.ts';
import type { ComputerOpponent, PositionToAnswer } from '../../src/computer/computerOpponent.ts';
import { type ComputerMatchOptions, ComputerPlay, type SavedMatch } from '../../src/computer/computerPlay.ts';
import { chooseComputerSetup, type KnownBeforehand } from '../../src/computer/computerSetups.ts';
import { LEVELS } from '../../src/computer/levels.ts';
import type { MoveChoice } from '../../src/computer/moveChoice.ts';
import { settle } from '../analysis/fakeEngine.ts';
import { seeded } from './support/random.ts';

const CLASSICAL = 'RNBQKBNR';
const FREE: ComputerMatchOptions = { level: 3, seriesLength: null, playerName: 'Anna' };
const SERIES: ComputerMatchOptions = { ...FREE, seriesLength: 4 };

const uci = (text: string): NormalMove => {
  const move = parseUciMove(text);
  if (!move) throw new Error(`Not a UCI move: ${text}`);
  return move;
};

/** An opponent whose answers the test gives itself. */
class FakeOpponent {
  readonly questions: PositionToAnswer[] = [];
  stops = 0;
  #reply: { give: (choice: MoveChoice) => void; fail: () => void } | undefined;

  prepare(): void {}
  close(): void {}

  stop(): void {
    this.stops += 1;
  }

  answer(question: PositionToAnswer): Promise<MoveChoice> {
    this.questions.push(question);
    return new Promise((give, fail) => (this.#reply = { give, fail: () => fail(new Error('not loaded')) }));
  }

  async reply(move: string, isBetter?: boolean): Promise<void> {
    this.#reply?.give({ move: uci(move), isBetter });
    await settle();
  }

  async fail(): Promise<void> {
    this.#reply?.fail();
    await settle();
  }
}

interface Wishes {
  saved?: SavedMatch | undefined;
  chooseSetup?: typeof chooseComputerSetup;
  random?: () => number;
}

const begin = (options: ComputerMatchOptions, { saved, ...others }: Wishes = {}) => {
  const opponent = new FakeOpponent();
  const heard: string[] = [];
  const sounds = { play: (cues: readonly { sound: string }[]) => void heard.push(...cues.map(({ sound }) => sound)) };
  const surroundings = {
    opponent: opponent as unknown as ComputerOpponent,
    sounds,
    onchange: () => {},
    chooseSetup: () => CLASSICAL,
    random: () => 0,
    ...others,
  };
  const play = new ComputerPlay(options, surroundings, saved);
  const sans = (): string => play.view.game?.snapshot.sans.join(' ') ?? '';
  return { play, opponent, heard, sans };
};

/** Free play that has begun, with both sides in the classical setup. */
const playing = (color: Color, wishes: Wishes = {}) => {
  const match = begin(FREE, wishes);
  match.play.chooseColor(color);
  match.play.submitSetup(CLASSICAL);
  return match;
};

describe('the computer’s setup', () => {
  const PLAYERS_SETUP = 'QNNBBRRK';

  test('the function that chooses it gets the level, the format and the finished games, and nothing else', () => {
    for (const options of [FREE, SERIES]) {
      const asked: string[] = [];
      const chooseSetup = (known: KnownBeforehand, random: () => number): string => {
        deepEqual(Object.keys(known).sort(), ['games', 'level', 'seriesLength']);
        asked.push(JSON.stringify(known));
        return chooseComputerSetup(known, random);
      };
      const { play } = begin(options, { chooseSetup, random: seeded(1) });
      equal(asked.length, 1);
      play.submitSetup(PLAYERS_SETUP);
      // The choice had been made before, and nobody asks again.
      equal(asked.length, 1);
      play.resign();
      play.startNextGame();
      equal(asked.length, 2);
      equal(asked[0]?.includes(PLAYERS_SETUP), false);
      equal(asked[1]?.includes(PLAYERS_SETUP), true);
      play.submitSetup('NQNBBRKR');
      equal(asked.join().includes('NQNBBRKR'), false);
    }
  });

  test('it is the same whatever the player builds', () => {
    for (const level of LEVELS) {
      const answers = ['QNNBBRRK', 'KRRBBNNQ', CLASSICAL].map(code => {
        const { play } = begin({ ...FREE, level }, { chooseSetup: chooseComputerSetup, random: seeded(level) });
        play.submitSetup(code);
        return play.view.game?.setups[1];
      });
      equal(new Set(answers).size, 1);
    }
  });

  test('before the reveal it is neither in the view nor in what the browser keeps', () => {
    const { play } = begin(SERIES, { chooseSetup: () => 'BKBRRQNN' });
    equal(JSON.stringify([play.view, play.saved]).includes('BKBRRQNN'), false);
    play.submitSetup(CLASSICAL);
    equal(JSON.stringify(play.saved).includes('BKBRRQNN'), true);
  });

  test('in a series both sides obey the king rule', () => {
    const { play } = begin({ ...SERIES, seriesLength: 8 }, { chooseSetup: chooseComputerSetup, random: seeded(5) });
    play.submitSetup(CLASSICAL);
    play.resign();
    play.startNextGame();
    throws(() => play.submitSetup(CLASSICAL), /king rule/);
    play.submitSetup('KRRBBNNQ');
    const kings = [...play.view.games.map(({ setups }) => setups[1]), play.view.game?.setups[1] ?? ''].map(kingFile);
    equal(new Set(kings).size, 2);
  });
});

describe('a game', () => {
  test('player and computer move in turns', async () => {
    const { play, opponent, sans, heard } = playing('white');
    equal(opponent.questions.length, 0);
    play.play(uci('e2e4'));
    deepEqual(opponent.questions.map(({ moves }) => moves), [['e2e4']]);
    await opponent.reply('d7d5');
    play.play(uci('e4d5'));
    equal(sans(), 'e4 d5 exd5');
    deepEqual(heard, ['notify', 'move', 'move', 'capture']);
  });

  test('the computer begins if it has White', async () => {
    const { opponent, sans } = playing('black');
    await opponent.reply('e2e4');
    equal(sans(), 'e4');
  });

  test('illegal moves are refused by the rules', () => {
    const { play, sans } = playing('white');
    throws(() => play.play(uci('e2e5')), /Illegal move/);
    equal(sans(), '');
  });

  test('the rules end the game, and the player hears the own result', async () => {
    const { play, opponent, heard } = playing('white');
    for (const [own, answer] of [['f2f3', 'e7e5'], ['g2g4', 'd8h4']] as const) {
      play.play(uci(own));
      await opponent.reply(answer);
    }
    deepEqual(play.view.game?.outcome, { reason: 'checkmate', winner: 'black' });
    deepEqual(scoreOf(play.view.games), [0, 1]);
    equal(heard.at(-1), 'loss');
    equal(/\[White "Anna"\]\n\[Black "Computer \(level 3\)"\]/.test(play.view.games[0]?.pgn ?? ''), true);
  });

  test('resigning while the computer is thinking', async () => {
    const { play, opponent, sans } = playing('white');
    play.play(uci('e2e4'));
    play.resign();
    equal(opponent.stops, 1);
    await opponent.reply('e7e5');
    equal(sans(), 'e4');
    deepEqual(scoreOf(play.view.games), [0, 1]);
  });

  test('an engine that cannot be loaded can be tried again', async () => {
    const { play, opponent, sans } = playing('black');
    await opponent.fail();
    equal(play.view.hasEngineFailed, true);
    equal(opponent.questions.length, 1);
    play.retry();
    equal(play.view.hasEngineFailed, false);
    await opponent.reply('e2e4');
    equal(sans(), 'e4');
  });
});

describe('taking back', () => {
  test('removes the own move and the answer to it', async () => {
    const { play, opponent, sans, heard } = playing('white');
    equal(play.view.canTakeBack, false);
    play.play(uci('e2e4'));
    await opponent.reply('e7e5');
    play.play(uci('d2d4'));
    await opponent.reply('e5d4');
    play.takeBack();
    equal(sans(), 'e4 e5');
    deepEqual(heard.slice(-2), ['capture', 'move']);
    play.takeBack();
    equal(sans(), '');
    equal(play.view.canTakeBack, false);
    play.takeBack();
    play.play(uci('c2c4'));
    deepEqual(opponent.questions.at(-1)?.moves, ['c2c4']);
  });

  test('while the computer is thinking, only the own move goes, and the late answer is ignored', async () => {
    const { play, opponent, sans } = playing('white');
    play.play(uci('e2e4'));
    play.takeBack();
    equal(opponent.stops, 1);
    await opponent.reply('e7e5');
    equal(sans(), '');
  });

  test('with Black the computer’s first move stays', async () => {
    const { play, opponent, sans } = playing('black');
    await opponent.reply('e2e4');
    equal(play.view.canTakeBack, false);
    play.play(uci('e7e5'));
    await opponent.reply('g1f3');
    play.takeBack();
    equal(sans(), 'e4');
    equal(opponent.questions.length, 2);
  });

  test('a finished game stays finished', () => {
    const { play, sans } = playing('white');
    play.play(uci('e2e4'));
    play.resign();
    equal(play.view.canTakeBack, false);
    play.takeBack();
    equal(sans(), 'e4');
  });
});

describe('draws', () => {
  const ROUND = [['g1f3', 'g8f6'], ['f3g1', 'f6g8']] as const;

  const repeating = async (isBetter: boolean) => {
    const match = playing('white');
    for (const [own, answer] of [...ROUND, ROUND[0]]) {
      match.play.play(uci(own));
      await match.opponent.reply(answer, isBetter);
    }
    match.play.play(uci('f3g1'));
    return match;
  };

  test('the computer claims one with its next move if it is not better', async () => {
    const { play, opponent, sans } = await repeating(false);
    await opponent.reply('f6g8', false);
    deepEqual(play.view.game?.outcome, { reason: 'threefoldRepetition', winner: undefined });
    equal(sans().split(' ').length, 7);
  });

  test('otherwise it plays on, and the player can claim', async () => {
    const { play, opponent } = await repeating(true);
    await opponent.reply('f6g8', true);
    equal(play.view.game?.outcome, undefined);
    play.claimDraw();
    deepEqual(play.view.game?.outcome, { reason: 'threefoldRepetition', winner: undefined });
  });
});

describe('colours', () => {
  test('in free play the player chooses before every game; the other colour is proposed next', () => {
    const { play } = begin(FREE);
    equal(play.view.color, undefined);
    play.chooseColor('black');
    play.submitSetup(CLASSICAL);
    equal(play.view.game?.white, 1);
    play.resign();
    play.startNextGame();
    equal(play.view.color, 'white');
    play.chooseColor('black');
    play.submitSetup(CLASSICAL);
    equal(play.view.game?.white, 1);
  });

  test('in a series they are drawn once and then alternate', () => {
    for (const [value, white] of [[0.2, 0], [0.8, 1]] as const) {
      const { play } = begin(SERIES, { random: () => value });
      throws(() => play.chooseColor('white'), /alternate/);
      play.submitSetup(CLASSICAL);
      equal(play.view.game?.white, white);
      play.resign();
      play.startNextGame();
      equal(play.view.color, white === 0 ? 'black' : 'white');
    }
  });
});

describe('going on after a reload', () => {
  /** What is left of a match once it has been through the browser's storage. */
  const reloaded = (play: ComputerPlay): SavedMatch => {
    const contents = new Map<string, string>();
    const storage = {
      getItem: (key: string) => contents.get(key) ?? null,
      setItem: (key: string, value: string) => void contents.set(key, value),
    };
    new ComputerMemory(storage).match = play.saved;
    const { match } = new ComputerMemory(storage);
    if (!match) throw new Error('The match was not kept');
    return match;
  };

  const shown = ({ view }: ComputerPlay) => {
    const { game, ...others } = view;
    return { ...others, game: game && { ...game, revealedAt: undefined, snapshot: [game.snapshot.sans, game.snapshot.position.toFen()] } };
  };

  test('while the player is building', () => {
    const { play } = begin(FREE);
    play.submitSetup(CLASSICAL);
    play.resign();
    play.startNextGame();
    play.chooseColor(undefined);
    const again = begin(FREE, { saved: reloaded(play) });
    deepEqual(shown(again.play), shown(play));
  });

  test('the reveal is not repeated', () => {
    const { play } = playing('white');
    equal(typeof play.view.game?.revealedAt, 'number');
    equal(begin(FREE, { saved: reloaded(play) }).play.view.game?.revealedAt, undefined);
  });

  test('during a game; a computer that was thinking begins anew, and nothing old is heard', async () => {
    const { play, opponent } = playing('white');
    play.play(uci('e2e4'));
    await opponent.reply('e7e5');
    play.play(uci('g1f3'));
    const again = begin(FREE, { saved: reloaded(play) });
    deepEqual(shown(again.play), shown(play));
    deepEqual(again.opponent.questions.map(({ moves }) => moves), [['e2e4', 'e7e5', 'g1f3']]);
    deepEqual(again.heard, []);
    await again.opponent.reply('b8c6');
    equal(again.sans(), 'e4 e5 Nf3 Nc6');
    again.play.takeBack();
    equal(again.sans(), 'e4 e5');
  });

  test('at the result, also after a claimed draw, and with the series over', async () => {
    const { play } = begin(SERIES);
    play.submitSetup(CLASSICAL);
    play.play(uci('e2e4'));
    play.leave();
    const again = begin(SERIES, { saved: reloaded(play) });
    deepEqual(shown(again.play), shown(play));
    deepEqual(again.play.view.seriesEnd, { winner: 1, reason: 'left' });
    equal(again.opponent.questions.length, 0);
    again.play.startNextGame();
    deepEqual([again.play.view.games, again.play.view.gameNumber], [[], 1]);
  });

  test('a match that the rules do not allow is refused', () => {
    const { play } = playing('white');
    play.play(uci('e2e4'));
    const { game, ...others } = reloaded(play);
    if (!game) throw new Error('The game is missing');
    const saved = { ...others, game: { ...game, moves: ['e2e5'] } };
    throws(() => begin(FREE, { saved }), /Illegal move/);
  });
});

test('the question tells the engine how the position came about', async () => {
  const { play, opponent } = playing('white');
  play.play(uci('e2e4'));
  const [question] = opponent.questions;
  equal(question?.startFen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w HAha - 0 1');
  equal(question?.position.legalMoves().map(makeUci).includes('e7e5'), true);
});
