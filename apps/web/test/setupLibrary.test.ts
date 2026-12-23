import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SetupLibrary, type SetupStorage } from '../src/setupLibrary.ts';

const memoryStorage = (content: string | null = null): SetupStorage => {
  let stored = content;
  return {
    getItem: () => stored,
    setItem: (_, value) => {
      stored = value;
    },
  };
};

const fail = (): never => {
  throw new Error('blocked');
};

const summary = (library: SetupLibrary): string[] => library.list().map(({ name, code }) => `${name} ${code}`);

const idOf = (library: SetupLibrary, name: string): string =>
  library.list().find(setup => setup.name === name)?.id ?? '';

test('setups are saved, renamed and removed, and are still there after a reload', () => {
  const storage = memoryStorage();
  const library = new SetupLibrary(storage);
  library.save('First', 'RNBQKBNR');
  library.save('Second', 'NRKBBQRN');
  library.save('Third', 'BKNNQBRR');
  library.change(idOf(library, 'Second'), { name: 'Renamed' });
  library.remove(idOf(library, 'First'));
  deepEqual(summary(new SetupLibrary(storage)), ['Renamed NRKBBQRN', 'Third BKNNQBRR']);
});

test('one setup can be the default until it is removed or another one is chosen', () => {
  const storage = memoryStorage();
  const library = new SetupLibrary(storage);
  library.save('First', 'RNBQKBNR');
  library.save('Second', 'NRKBBQRN');
  equal(library.defaultSetup(), undefined);
  library.setDefault(idOf(library, 'First'));
  library.setDefault(idOf(library, 'Second'));
  library.change(idOf(library, 'Second'), { name: 'Renamed' });
  equal(new SetupLibrary(storage).defaultSetup()?.name, 'Renamed');
  equal(library.list().filter(({ isDefault }) => isDefault).length, 1);
  library.setDefault(undefined);
  equal(library.defaultSetup(), undefined);
  library.setDefault(idOf(library, 'First'));
  library.remove(idOf(library, 'First'));
  equal(library.defaultSetup(), undefined);
});

describe('damaged storage', () => {
  test('is treated as empty and can be used again', () => {
    for (const content of ['', '{oops', 'null', '42', '{"id":"1"}']) {
      const library = new SetupLibrary(memoryStorage(content));
      deepEqual(library.list(), [], content);
      library.save('New', 'RNBQKBNR');
      deepEqual(summary(library), ['New RNBQKBNR'], content);
    }
  });

  test('loses only the damaged entries', () => {
    const good = { id: '1', name: 'Good', code: 'RNBQKBNR' };
    const damaged = [null, 7, { ...good, id: 2 }, { id: '3', name: 'No code' }, { ...good, id: '4', code: 'RNB' }, good];
    deepEqual(new SetupLibrary(memoryStorage(JSON.stringify([good, ...damaged]))).list(), [good]);
  });
});

describe('without storage setups last as long as the page', () => {
  const storages: [string, SetupStorage | undefined][] = [
    ['blocked entirely', undefined],
    ['reading fails', { getItem: fail, setItem: fail }],
    ['writing fails', { getItem: () => null, setItem: fail }],
  ];
  for (const [name, storage] of storages) {
    test(name, () => {
      const library = new SetupLibrary(storage);
      deepEqual(library.list(), []);
      library.save('Kept', 'RNBQKBNR');
      deepEqual(summary(library), ['Kept RNBQKBNR']);
      equal(library.isPersistent, false);
    });
  }
});

test('an edited setup keeps its place and the default mark, and decks of an older version stay as they are', () => {
  const older = [
    { id: 'a', name: 'First', code: 'RNBQKBNR' },
    { id: 'b', name: 'Cannon', code: 'BBNNRRQK', isDefault: true },
    { id: 'c', name: 'Third', code: 'BKNNQBRR' },
  ];
  const storage = memoryStorage(JSON.stringify(older));
  const library = new SetupLibrary(storage);
  deepEqual(library.list(), older);
  library.change('b', { name: 'Big cannon', code: 'BBNNRRKQ' });
  library.change('gone', { name: 'Nobody' });
  library.save('New', 'NRKBBQRN');
  deepEqual(summary(new SetupLibrary(storage)), [
    'First RNBQKBNR', 'Big cannon BBNNRRKQ', 'Third BKNNQBRR', 'New NRKBBQRN',
  ]);
  equal(new SetupLibrary(storage).defaultSetup()?.name, 'Big cannon');
});
