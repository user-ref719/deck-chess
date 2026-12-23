import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { invitedHelpAddress, pageAddress, readAddress, roomAddress } from '../src/pageAddress.ts';

test('every address leads back to its page', () => {
  for (const page of ['analysis', 'computer', 'decks', 'credits', 'help'] as const) {
    deepEqual(readAddress(new URL(pageAddress(page), 'https://example.org').search), { page });
  }
  deepEqual(readAddress(new URL(roomAddress('a&b'), 'https://example.org').search), { roomId: 'a&b', setupMinutes: 1 });
});

test('links from before the home screen had the form still work', () => {
  deepEqual(readAddress('?room=abc'), { roomId: 'abc', setupMinutes: 1 });
  deepEqual(readAddress('?analysis=somefen&moves=e2e4&at=1'), { page: 'analysis' });
  deepEqual(readAddress(''), {});
  equal(readAddress('?room=').roomId, undefined);
});

test('an invite link says how long the players can build, and nonsense counts as one minute', () => {
  deepEqual(readAddress('?room=abc&build=5'), { roomId: 'abc', setupMinutes: 5 });
  for (const nonsense of ['0', '3', '05', 'x', '']) equal(readAddress(`?room=abc&build=${nonsense}`).setupMinutes, 1);
});

test('an invited player finds the way from the explanation of the game back to the invitation', () => {
  const read = (address: string) => readAddress(new URL(address, 'https://example.org').search);
  deepEqual(read(invitedHelpAddress('abc', 5)), { roomId: 'abc', setupMinutes: 5, page: 'help' });
  deepEqual(read(roomAddress('abc', 5)), { roomId: 'abc', setupMinutes: 5 });
});
