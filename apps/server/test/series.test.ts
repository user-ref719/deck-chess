import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { FILES, isValidSetupCode, kingFile, nextWhite, scoreOf } from 'rules';
import { type RoomSetup, setupPhase, submitSetups, TestLobby, type TwoPlayers } from './support/fakePlayers.ts';

const withKingOn = (file: number): string => `${'QRRBBNN'.slice(0, file)}K${'QRRBBNN'.slice(file)}`;

const series = (options: RoomSetup = {}): TwoPlayers => setupPhase({ seriesLength: 4, ...options });

const nextGame = ({ anna, boris }: TwoPlayers): void => {
  anna.send({ type: 'game:next' });
  boris.send({ type: 'game:next' });
};

/** Plays one game with both kings on `file`; `loser` resigns, without one the players agree on a draw. */
const playGame = (players: TwoPlayers, file: number, loser?: 'anna' | 'boris'): void => {
  submitSetups(players, withKingOn(file), withKingOn(file));
  if (loser) return players[loser].send({ type: 'resign' });
  players.anna.send({ type: 'draw:offer' });
  players.boris.send({ type: 'draw:accept' });
};

const stateOf = ({ anna }: TwoPlayers) => anna.last('room:state');
const historyOf = ({ anna }: TwoPlayers) => anna.last('room:history').games;

describe('both formats', () => {
  for (const seriesLength of [null, 4] as const) {
    const name = seriesLength === null ? 'free play' : 'a series';

    const again = ({ anna, boris }: TwoPlayers): void => {
      for (const player of [anna, boris]) player.send({ type: seriesLength === null ? 'rematch:offer' : 'game:next' });
    };

    test(`${name}: colours are drawn for the first game and then alternate`, () => {
      const test = new TestLobby();
      test.firstPlayerColor = 'black';
      const players = setupPhase({ test, seriesLength });
      const colors = [0, 1, 2, 3].map(file => {
        if (file > 0) again(players);
        playGame(players, file);
        return players.anna.last('game:start').you;
      });
      deepEqual(colors, ['black', 'white', 'black', 'white']);
      equal(nextWhite(historyOf(players)), 1);
    });

    test(`${name}: score, setups and PGNs of all games are in the history of both players`, () => {
      const players = setupPhase({ seriesLength });
      playGame(players, 0, 'boris');
      again(players);
      playGame(players, 1);
      const games = historyOf(players);
      deepEqual(players.boris.last('room:history').games, games);
      deepEqual(games.map(({ setups, white, winner, reason }) => ({ setups, white, winner, reason })), [
        { setups: [withKingOn(0), withKingOn(0)], white: 0, winner: 0, reason: 'resignation' },
        { setups: [withKingOn(1), withKingOn(1)], white: 1, winner: null, reason: 'agreement' },
      ]);
      deepEqual(scoreOf(games), [1.5, 0.5]);
      deepEqual(games.map(({ pgn }) => pgn), players.test.savedGames.map(({ pgn }) => pgn));
      deepEqual(games.map(({ pgn }) => /Round "(\d)"\]\n\[White "(\w+)/.exec(pgn)?.slice(1)), [['1', 'Anna'], ['2', 'Boris']]);
    });
  }
});

describe('free play', () => {
  const rematch = ({ anna, boris }: TwoPlayers): void => {
    anna.send({ type: 'rematch:offer' });
    boris.send({ type: 'rematch:accept' });
  };

  test('goes on for as many rematches as the players like, without a king rule', () => {
    const players = setupPhase();
    for (let game = 1; game <= 12; game += 1) {
      equal(stateOf(players).gameNumber, game);
      playGame(players, 4, 'anna');
      equal(stateOf(players).seriesEnd, null);
      equal(stateOf(players).nextGameInMs, null);
      rematch(players);
    }
    deepEqual(scoreOf(historyOf(players)), [0, 12]);
  });

  test('waits for both players, however long it takes', () => {
    const players = setupPhase();
    playGame(players, 4);
    players.anna.send({ type: 'rematch:offer' });
    players.test.time.advance(600_000);
    equal(stateOf(players).phase, 'finished');
    equal(players.anna.refused({ type: 'game:next' }), 'noNextGame');
    equal(players.anna.refused({ type: 'series:leave' }), 'seriesNotRunning');
  });

  test('plays the previous setup when the time runs out, not the default one', () => {
    const players = setupPhase({ annasDefault: 'BBNNRRQK' });
    playGame(players, 3);
    rematch(players);
    players.test.time.advance(60_000);
    deepEqual(players.anna.last('game:start').setups, { white: withKingOn(3), black: withKingOn(3) });
  });
});

describe('the king rule of a series', () => {
  test("refuses a file of the player's own king; another setup can still be submitted", () => {
    const players = series();
    playGame(players, 4);
    nextGame(players);
    const { anna, boris } = players;
    equal(anna.refused({ type: 'setup:submit', setup: 'RNBQKBNR' }), 'kingFileUsed');
    equal(stateOf(players).players[0]?.ready, false);
    anna.send({ type: 'setup:submit', setup: withKingOn(5) });
    boris.send({ type: 'setup:submit', setup: withKingOn(6) });
    equal(boris.last('game:start').setups.black, withKingOn(5));
  });

  test("does not care about the opponent's king", () => {
    const players = series();
    submitSetups(players, withKingOn(0), withKingOn(1));
    players.anna.send({ type: 'resign' });
    nextGame(players);
    submitSetups(players, withKingOn(1), withKingOn(0));
    equal(players.anna.count('game:start'), 2);
  });

  test('leaves one single file for the last game of a series of 8', () => {
    const players = series({ seriesLength: 8 });
    for (let file = 0; file < 7; file += 1) {
      playGame(players, file);
      nextGame(players);
    }
    equal(stateOf(players).gameNumber, 8);
    const accepted = FILES.filter(file => {
      const answer = players.anna.refused({ type: 'setup:submit', setup: withKingOn(file) });
      if (answer !== 'accepted') equal(answer, 'kingFileUsed');
      return answer === 'accepted';
    });
    deepEqual(accepted, [7]);

    // Boris runs out of time: the only possible file is found for him, too.
    players.test.time.advance(60_000);
    equal(kingFile(players.anna.last('game:start').setups.white), 7);
    players.anna.send({ type: 'draw:offer' });
    players.boris.send({ type: 'draw:accept' });
    deepEqual(stateOf(players).seriesEnd, { winner: null, reason: 'score' });
    const files = historyOf(players).map(({ setups }) => kingFile(setups[1]));
    deepEqual(files, [...FILES]);
  });
});

describe('when the time runs out in a series', () => {
  const played = (previous: string[], annasDefault?: string): string => {
    const players = series({ seriesLength: 8, ...(annasDefault && { annasDefault }) });
    previous.forEach((setup, index) => {
      submitSetups(players, setup, withKingOn(index));
      players.anna.send({ type: 'draw:offer' });
      players.boris.send({ type: 'draw:accept' });
      nextGame(players);
    });
    players.test.time.advance(60_000);
    const { you, setups } = players.anna.last('game:start');
    return setups[you];
  };

  test('the default setup is played, if its king file is free', () => {
    equal(played(['RNBQKBNR'], 'BBNNRRQK'), 'BBNNRRQK');
  });

  test('otherwise the mirror image of the previous setup', () => {
    equal(played(['BBNNRRQK', 'NRKBBQRN'], 'BBNNRRQK'), 'NRQBBKRN');
    equal(played(['RNBQKBNR']), 'RNBKQBNR');
  });

  test('otherwise a random setup that obeys the king rule', () => {
    const setup = played(['NRKBBQRN', 'NRQBBKRN'], 'NRKBBQRN');
    equal(isValidSetupCode(setup), true);
    equal([2, 5].includes(kingFile(setup)), false);
  });
});

describe('between two games of a series', () => {
  test('the setup phase starts as soon as both players want it', () => {
    const players = series();
    const { anna, boris } = players;
    equal(anna.refused({ type: 'game:next' }), 'noNextGame');
    playGame(players, 0);
    equal(stateOf(players).nextGameInMs, 30_000);
    anna.send({ type: 'game:next' });
    deepEqual(boris.last('room:state').players.map(({ ready }) => ready), [true, false]);
    equal(stateOf(players).phase, 'finished');
    boris.send({ type: 'game:next' });
    const { phase, gameNumber, nextGameInMs, setupEndsInMs, players: seats } = stateOf(players);
    deepEqual([phase, gameNumber, nextGameInMs, setupEndsInMs], ['setup', 2, null, 60_000]);
    deepEqual(seats.map(({ ready }) => ready), [false, false]);
  });

  test('or after 30 seconds, even if nobody is there', () => {
    const players = series();
    playGame(players, 0);
    players.boris.loseConnection();
    players.test.time.advance(29_999);
    equal(stateOf(players).phase, 'finished');
    players.test.time.advance(1);
    deepEqual([stateOf(players).phase, stateOf(players).setupEndsInMs], ['setup', 60_000]);
  });

  test('there is no rematch', () => {
    const players = series();
    playGame(players, 0);
    equal(players.anna.refused({ type: 'rematch:offer' }), 'seriesNotFinished');
    equal(players.boris.refused({ type: 'rematch:accept' }), 'seriesNotFinished');
  });
});

describe('the end of a series', () => {
  test('comes early when the opponent cannot catch up any more', () => {
    const players = series();
    for (const file of [0, 1]) {
      playGame(players, file, 'boris');
      equal(stateOf(players).seriesEnd, null);
      nextGame(players);
    }
    playGame(players, 2, 'boris');
    const { phase, seriesEnd, nextGameInMs, gameNumber } = stateOf(players);
    deepEqual([phase, seriesEnd, nextGameInMs, gameNumber], ['finished', { winner: 0, reason: 'score' }, null, 3]);
    equal(players.anna.refused({ type: 'game:next' }), 'noNextGame');
    players.test.time.advance(60_000);
    equal(stateOf(players).phase, 'finished');
  });

  test('can be a draw after the last game', () => {
    const players = series();
    const losers = ['anna', 'boris', undefined, undefined] as const;
    losers.forEach((loser, file) => {
      if (file > 0) nextGame(players);
      playGame(players, file, loser);
    });
    deepEqual(stateOf(players).seriesEnd, { winner: null, reason: 'score' });
  });

  test('allows a rematch: a new series of the same length in which everything starts afresh', () => {
    const players = series({ seriesLength: 6 });
    for (const file of [0, 1, 2, 3]) {
      if (file > 0) nextGame(players);
      playGame(players, file, 'anna');
    }
    deepEqual(stateOf(players).seriesEnd, { winner: 1, reason: 'score' });
    const { test, anna, boris } = players;
    anna.send({ type: 'rematch:offer' });
    boris.send({ type: 'rematch:offer' });
    const { phase, gameNumber, seriesLength, seriesEnd } = stateOf(players);
    deepEqual([phase, gameNumber, seriesLength, seriesEnd], ['setup', 1, 6, null]);
    deepEqual(historyOf(players), []);

    test.firstPlayerColor = 'black';
    playGame(players, 0, 'anna');
    equal(anna.last('game:start').you, 'black');
    equal(stateOf(players).seriesEnd, null);
  });
});

describe('giving up', () => {
  test('a game that is abandoned is lost alone; the series goes on', () => {
    const players = series();
    const { test, anna, boris } = players;
    submitSetups(players);
    test.time.advance(10_000);
    anna.loseConnection();
    test.time.advance(60_000);
    boris.send({ type: 'win:claim' });
    const { phase, seriesEnd, nextGameInMs } = boris.last('room:state');
    deepEqual([phase, seriesEnd, nextGameInMs], ['finished', null, 30_000]);
    deepEqual(scoreOf(boris.last('room:history').games), [0, 1]);
  });

  test('leaving the series during a game loses both', () => {
    const players = series();
    playGame(players, 0, 'boris');
    nextGame(players);
    submitSetups(players, withKingOn(1), withKingOn(1));
    players.anna.send({ type: 'series:leave' });
    deepEqual([players.boris.last('game:end').reason, players.boris.last('game:end').result], ['resignation', '1-0']);
    deepEqual(stateOf(players).seriesEnd, { winner: 1, reason: 'left' });
    equal(stateOf(players).nextGameInMs, null);
    equal(players.boris.refused({ type: 'series:leave' }), 'seriesNotRunning');
  });

  test('leaving the series is possible while building and between two games, too', () => {
    const building = series();
    building.boris.send({ type: 'series:leave' });
    const { phase, seriesEnd, setupEndsInMs } = stateOf(building);
    deepEqual([phase, seriesEnd, setupEndsInMs], ['finished', { winner: 0, reason: 'left' }, null]);
    building.test.time.advance(60_000);
    equal(building.anna.count('game:start'), 0);

    const between = series();
    playGame(between, 0);
    between.anna.send({ type: 'series:leave' });
    between.test.time.advance(30_000);
    deepEqual([stateOf(between).phase, stateOf(between).seriesEnd], ['finished', { winner: 1, reason: 'left' }]);
    between.anna.send({ type: 'rematch:offer' });
    between.boris.send({ type: 'rematch:accept' });
    deepEqual([stateOf(between).phase, stateOf(between).gameNumber], ['setup', 1]);
  });

  test('a player who leaves after the own flag has fallen loses the game on time', () => {
    const players = series();
    submitSetups(players);
    players.test.time.advanceWithoutAlarms(400_000);
    players.anna.send({ type: 'series:leave' });
    equal(players.boris.last('game:end').reason, 'timeout');
    deepEqual(stateOf(players).seriesEnd, { winner: 1, reason: 'left' });
  });

  test('nobody can leave a series that has no opponent yet', () => {
    const { test } = series();
    const eve = test.connect();
    const room = { type: 'room:create', seriesLength: 4, playerName: 'Eve' } as const;
    eve.send({ ...room, timeControl: { initialSeconds: 60, incrementSeconds: 0 } });
    equal(eve.refused({ type: 'series:leave' }), 'seriesNotRunning');
  });
});

describe('coming back', () => {
  test('score, earlier setups and the king rule are still there in the next setup phase', () => {
    const players = series();
    const { test, roomId, anna, boris } = players;
    playGame(players, 2, 'boris');
    anna.loseConnection();
    test.time.advance(30_000);
    const again = test.reconnect(roomId, anna.last('room:created').playerToken);
    deepEqual(again.received.map(({ type }) => type), ['room:history', 'room:state']);
    deepEqual(again.last('room:history'), boris.last('room:history'));
    const { gameNumber, seriesLength } = again.last('room:state');
    deepEqual([gameNumber, seriesLength], [2, 4]);
    equal(again.refused({ type: 'setup:submit', setup: withKingOn(2) }), 'kingFileUsed');
  });

  test('so is the end of a series that the opponent left meanwhile', () => {
    const { test, roomId, anna, boris } = series();
    anna.loseConnection();
    boris.send({ type: 'series:leave' });
    const again = test.reconnect(roomId, anna.last('room:created').playerToken);
    deepEqual(again.last('room:state').seriesEnd, { winner: 0, reason: 'left' });
    equal(again.count('game:sync'), 0);
  });
});

test('a room is not removed while its series goes on, but afterwards', () => {
  const players = series();
  const { test, anna, boris } = players;
  anna.loseConnection();
  boris.loseConnection();
  // Nobody ever moves: White loses every game on time, so each player gets two points.
  test.time.advance(4 * (60_000 + 10_000 + 300_000 + 30_000));
  equal(test.savedGames.length, 4);
  equal(test.lobby.roomCount, 1);
  test.time.advance(32 * 60_000);
  equal(test.lobby.roomCount, 0);
  deepEqual(test.errors, []);
});
