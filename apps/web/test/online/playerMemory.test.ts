import { equal } from 'node:assert/strict';
import { test } from 'node:test';
import { PlayerMemory } from '../../src/online/playerMemory.ts';
import type { SetupStorage } from '../../src/setupLibrary.ts';

const storageWith = (content: Map<string, string>): SetupStorage => ({
  getItem: key => content.get(key) ?? null,
  setItem: (key, value) => void content.set(key, value),
});

const blocked = (): never => {
  throw new Error('blocked');
};

test('name, seats and the sound switch are still there after a reload', () => {
  const content = new Map<string, string>();
  const memory = new PlayerMemory(storageWith(content));
  memory.name = 'Anna';
  memory.keepSeat({ roomId: 'one', playerToken: 'a', inviteLink: 'https://example.org' });
  memory.keepSeat({ roomId: 'two', playerToken: 'b' });
  memory.forgetSeat('one');
  equal(memory.isMuted, false);
  memory.isMuted = true;
  const again = new PlayerMemory(storageWith(content));
  equal(again.name, 'Anna');
  equal(again.isMuted, true);
  equal(again.seat('one'), undefined);
  equal(again.seat('two')?.playerToken, 'b');
});

test('only the latest seats are kept', () => {
  const memory = new PlayerMemory(storageWith(new Map()));
  for (let number = 1; number <= 25; number += 1) memory.keepSeat({ roomId: `room${number}`, playerToken: 'x' });
  equal(memory.seat('room5'), undefined);
  equal(memory.seat('room6')?.playerToken, 'x');
});

test('damaged entries do no harm', () => {
  for (const damaged of ['{oops', '7', '[null, {"roomId":"one"}]']) {
    const memory = new PlayerMemory(storageWith(new Map([['deck-chess.seats', damaged]])));
    equal(memory.seat('one'), undefined);
  }
});

test('without storage everything lasts as long as the page', () => {
  for (const storage of [undefined, { getItem: blocked, setItem: blocked }]) {
    const memory = new PlayerMemory(storage);
    memory.name = 'Anna';
    memory.isMuted = true;
    memory.keepSeat({ roomId: 'one', playerToken: 'a' });
    equal(memory.name, 'Anna');
    equal(memory.isMuted, true);
    equal(memory.seat('one')?.playerToken, 'a');
  }
});

test('the engine of the analysis board is on until somebody switches it off', () => {
  const storage = storageWith(new Map());
  const memory = new PlayerMemory(storage);
  equal(memory.isEngineOn, true);
  memory.isEngineOn = false;
  equal(new PlayerMemory(storage).isEngineOn, false);
});

test('the way back to the last room is offered as long as the server keeps it', () => {
  const memory = new PlayerMemory(storageWith(new Map()));
  equal(memory.recentRoom(0), undefined);
  // An entry of an earlier version of the site.
  memory.keepSeat({ roomId: 'old', playerToken: 'a' });
  equal(memory.recentRoom(0), undefined);
  memory.keepSeat({ roomId: 'one', playerToken: 'a', seenAt: 1_000 });
  equal(memory.recentRoom(30 * 60_000), 'one');
  equal(memory.recentRoom(31 * 60_000), undefined);
  memory.forgetSeat('one');
  equal(memory.recentRoom(2_000), undefined);
});
