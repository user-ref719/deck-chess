import { deepEqual, equal } from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { FakeTime } from './support/fakeTime.ts';
import { withServer } from './support/onlinePlayers.ts';

/** White castles with the king from b1 and the rook from g1, which only Deck Chess allows. */
const SETUPS = { white: 'NKBBQNRR', black: 'RNBQKBNR' };
const UCIS = `
  b2b4 g8f6 f1g3 b7b6 e2e3 b6b5 e1f1 c8a6 g3f5 h7h6 f5g7 f8g7 f1b5 e8h8 d1h5 d8c8 a1b3 g8h8 b5c5 f6d5
  c1b2 f7f6 b1g1 d5e3 c5e3 f6f5 e3e6 f5f4 e6b6 g7e5 b6b5 f4f3 h2h3 f8d8 b2e5 h8h7 b5d7 f3g2 d7c8 g2h1q
`.trim().split(/\s+/);
const MOVE_TEXT =
  '1. b4 Nf6 2. Ng3 b6 3. e3 b5 4. Qf1 Ba6 5. Nf5 h6 6. Nxg7+ Bxg7 7. Qxb5 O-O 8. Bh5 Qc8 9. Nb3 Kh8 ' +
  '10. Qc5 Nd5 11. Bb2 f6 12. O-O Nxe3+ 13. Qxe3 f5 14. Qe6 f4 15. Qb6 Be5 16. Qb5 f3 17. h3 Rd8 ' +
  '18. Bxe5+ Kh7 19. Qxd7 fxg2 20. Qxc8 gxh1=Q# 0-1';

const savedGames = (path: string): Record<string, unknown>[] => {
  const database = new DatabaseSync(path);
  try {
    return database.prepare('SELECT result, reason, pgn, finished_at FROM games').all().map(row => ({ ...row }));
  } finally {
    database.close();
  }
};

test('two players create a room, build setups, play until mate and find the game saved', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'deck-chess-'));
  const databasePath = join(folder, 'games.sqlite');
  const time = new FakeTime();
  let pgn = '';
  try {
    await withServer({ databasePath, time, pickColor: () => 'white' }, async ({ connect, log }) => {
      const anna = connect();
      await anna.send({
        type: 'room:create',
        seriesLength: 4,
        timeControl: { initialSeconds: 180, incrementSeconds: 2 },
        setupMinutes: 2,
        playerName: 'Anna',
      });
      const { inviteLink, roomId } = await anna.wait('room:created');
      equal(inviteLink, `https://example.org/play/?room=${roomId}&build=2`);

      const boris = connect();
      const invitedTo = new URL(inviteLink).searchParams.get('room') ?? '';
      await boris.send({ type: 'room:join', roomId: invitedTo, playerName: 'Boris' });
      await boris.wait('room:joined');
      await anna.send({ type: 'setup:submit', setup: SETUPS.white });
      await boris.send({ type: 'setup:submit', setup: SETUPS.black });
      const [annasStart, borissStart] = [await anna.wait('game:start'), await boris.wait('game:start')];
      deepEqual([annasStart.you, borissStart.you], ['white', 'black']);
      deepEqual([annasStart.setups, borissStart.setups], [SETUPS, SETUPS]);
      time.advance(10_000);

      for (const [index, uci] of UCIS.entries()) {
        time.advance(1000);
        await (index % 2 === 0 ? anna : boris).send({ type: 'move', uci });
        for (const player of [anna, boris]) equal((await player.wait('move:ok', index + 1)).uci, uci);
      }

      const end = await anna.wait('game:end');
      deepEqual(await boris.wait('game:end'), end);
      deepEqual([end.result, end.reason], ['0-1', 'checkmate']);
      // 20 moves each: one second to think, two seconds of increment.
      deepEqual(end.clocks, { whiteMs: 200_000, blackMs: 200_000, running: null, startsInMs: 0 });
      equal(end.pgn.endsWith(`\n\n${MOVE_TEXT}\n`), true);
      equal(log.some(line => JSON.parse(line).level >= 50), false);
      pgn = end.pgn;
    });
    deepEqual(savedGames(databasePath), [
      { result: '0-1', reason: 'checkmate', pgn, finished_at: '2026-12-22T20:00:00.000Z' },
    ]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
