import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { pageAddress, readAddress, roomAddress } from '../src/pageAddress.ts';

test('every address leads back to its page', () => {
  for (const page of ['analysis', 'computer', 'decks', 'credits'] as const) {
    deepEqual(readAddress(new URL(pageAddress(page), 'https://example.org').search), { page });
  }
  deepEqual(readAddress(new URL(roomAddress('a&b'), 'https://example.org').search), { roomId: 'a&b' });
});

test('links from before the home screen had the form still work', () => {
  deepEqual(readAddress('?room=abc'), { roomId: 'abc' });
  deepEqual(readAddress('?analysis=somefen&moves=e2e4&at=1'), { page: 'analysis' });
  deepEqual(readAddress(''), {});
  equal(readAddress('?room=').roomId, undefined);
});
