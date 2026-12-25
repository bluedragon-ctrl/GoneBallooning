import { beforeEach, describe, expect, test } from 'vitest';
import { GENERATOR_VERSION, parseSave, toSave, type SaveData } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import { Autosave, chooseWorld, SaveStore, type SaveResult } from '../src/ui/saves';

class FakeStorage implements Storage {
  readonly map = new Map<string, string>();
  full = false;
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) {
    if (this.full) throw new Error('QuotaExceededError');
    this.map.set(k, v);
  }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
const throwing = new Proxy({} as Storage, { get() { throw new Error('SecurityError'); } });

const template = toSave(new Simulation('template'));
const journey = (seed: string, time = 100, more: Partial<SaveData> = {}): SaveData => ({ ...structuredClone(template), seed, time, ...more });
const put = (s: FakeStorage, save: SaveData, savedAt: number) => s.map.set('gone-ballooning/journey/' + save.seed, JSON.stringify({ ...save, savedAt }));

let storage: FakeStorage, store: SaveStore;
beforeEach(() => {
  storage = new FakeStorage();
  store = new SaveStore(storage);
});

describe('save store', () => {
  test('keeps one journey per world, under keys with the name of the game', () => {
    storage.map.set('another-project', '{}');
    for (const s of [journey('a', 1), journey('b', 2), journey('a', 3)]) expect(store.write(s)).toBe('saved');
    expect(store.load('a')?.save).toMatchObject({ seed: 'a', time: 3 });
    expect(store.list().map((j) => j.save.seed).sort()).toEqual(['a', 'b']);
    for (const k of storage.map.keys()) if (k !== 'another-project') expect(k).toMatch(/^gone-ballooning\//);
  });

  test('keeps settings apart from journeys, and never throws', () => {
    store.keepSetting('sound', 'off');
    expect(store.setting('sound')).toBe('off');
    expect(store.list()).toEqual([]);
    const blocked = new SaveStore(throwing);
    blocked.keepSetting('sound', 'off');
    expect(blocked.setting('sound')).toBeNull();
  });

  test('an older tab does not write over a journey that is further along, unless asked', () => {
    store.write(journey('a', 500));
    expect(store.write(journey('a', 200))).toBe('behind');
    expect(store.load('a')?.save.time).toBe(500);
    expect(store.write(journey('a', 200), true)).toBe('saved');
    expect(store.load('a')?.save.time).toBe(200);
  });

  test('missing, blocked or full storage never throws', () => {
    storage.full = true;
    for (const s of [new SaveStore(null), new SaveStore(throwing), store]) {
      expect(s.write(journey('a'))).toBe('failed');
      expect(s.write(journey('a'), true)).toBe('failed');
      expect(s.load('a')).toBeNull();
      expect(s.list()).toEqual([]);
      expect(chooseWorld('a', null, s)).toEqual({ seed: 'a', save: undefined, unreadable: false, landChanged: false });
      expect(chooseWorld(null, null, s).seed).not.toBe('');
      expect(chooseWorld(null, journey('b'), s).save?.seed).toBe('b');
    }
  });
});

describe('choosing the world', () => {
  test('a link opens its world and continues the own journey there', () => {
    put(storage, journey('mine', 900), 2);
    put(storage, journey('shared', 300), 1);
    expect(chooseWorld(' Shared ', null, store).save?.time).toBe(300);
    expect(chooseWorld('never seen', null, store)).toMatchObject({ seed: 'never seen', save: undefined });
    expect(store.load('mine')?.save.time).toBe(900);
  });

  test('without a seed the world played last goes on', () => {
    put(storage, journey('old'), 1);
    put(storage, journey('last'), 3);
    put(storage, journey('middle'), 2);
    expect(chooseWorld(null, null, store).seed).toBe('last');
    expect(chooseWorld('', null, store).seed).toBe('last');
  });

  test('a journey from a file wins and is stored, also when it goes back in time', () => {
    put(storage, journey('a', 900), 1);
    expect(chooseWorld('a', journey('a', 50), store).save?.time).toBe(50);
    expect(store.load('a')?.save.time).toBe(50);
  });

  test('a damaged save starts a new journey and is set aside, not deleted', () => {
    storage.map.set('gone-ballooning/journey/a', '{"format":1,');
    expect(chooseWorld('a', null, store)).toMatchObject({ save: undefined, unreadable: true });
    expect([...storage.map.entries()]).toEqual([['gone-ballooning/unreadable/a', '{"format":1,']]);
    expect(chooseWorld('a', null, store).unreadable).toBe(false);
  });

  test('tells when the save comes from another generator version', () => {
    put(storage, journey('a', 1, { generator: GENERATOR_VERSION + 1 }), 1);
    put(storage, journey('b', 1), 1);
    expect(chooseWorld('a', null, store).landChanged).toBe(true);
    expect(chooseWorld('b', null, store).landChanged).toBe(false);
  });
});

describe('autosave', () => {
  const burn = { burn: true, vent: false, lever: 0 };
  test('begins with the first burn and then saves regularly', () => {
    const sim = new Simulation('auto'), saver = new Autosave(sim, store, false, () => {});
    sim.step({ burn: false, vent: false, lever: 0 });
    saver.auto();
    expect(store.load('auto')).toBeNull();
    sim.step(burn);
    saver.update(5);
    expect(store.load('auto')).toBeNull();
    saver.update(6);
    expect(store.load('auto')?.save).toEqual(expect.objectContaining(toSave(sim)));
  });

  test('saves on request at any time, and never after it was stopped', () => {
    const sim = new Simulation('auto'), saver = new Autosave(sim, store, false, () => {});
    expect(saver.now()).toBe('saved');
    const { time } = store.load('auto')!.save;
    sim.step(burn);
    saver.stop();
    saver.auto();
    expect(store.load('auto')?.save.time).toBe(time);
  });

  test('warns once per problem, not every time', () => {
    const seen: SaveResult[] = [], sim = new Simulation('auto'), saver = new Autosave(sim, store, true, (p) => seen.push(p));
    storage.full = true;
    saver.auto();
    saver.auto();
    storage.full = false;
    store.write(journey('auto', 1e6));
    saver.auto();
    saver.auto();
    expect(seen).toEqual(['failed', 'behind']);
  });
});

test('numbers that would hang the game are refused, and seeds are cleaned up', () => {
  const far = journey('a');
  far.balloon.x = 1e300;
  expect(parseSave(JSON.stringify(far))).toBeNull();
  expect(parseSave(JSON.stringify(journey('a', 1e15)))).toBeNull();
  expect(parseSave(JSON.stringify(journey(' My  World ')))?.seed).toBe('my world');
  expect(parseSave(JSON.stringify(journey('  ')))).toBeNull();
});
