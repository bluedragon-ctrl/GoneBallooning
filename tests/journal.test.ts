import { describe, expect, test } from 'vitest';
import { SPECIES } from '../src/data/animals';
import { LANDMARKS } from '../src/data/landmarks';
import { AIR_BIRDS } from '../src/data/smallLife';
import { discoveryName, DISCOVERIES, FISH_NAMES, type Subject } from '../src/data/photos';
import { entriesOf, entryKey, isBetter, PhotoStore, type Entry } from '../src/ui/photos';

const animal = (id: string, stars: number): Subject => ({ kind: 'animal', id, stars });
const photo = (...subjects: Subject[]) => ({ subjects }) as unknown as Entry['photo'];
const entry = (stars: number, more: Partial<Entry> = {}): Entry => ({ ...entriesOf(photo(animal('fox', stars)))[0], ...more });

describe('the journal', () => {
  test('counts herds as one, every landmark, the villages and every sight', () => {
    expect(DISCOVERIES).toEqual({ animal: 76, landmark: Object.keys(LANDMARKS).length + 1, sky: 18 });
    expect(entryKey(animal('fawn', 1))).toBe(entryKey(animal('buck', 1)));
    const ids = [...Object.keys(SPECIES), ...Object.keys(AIR_BIRDS), ...Object.keys(FISH_NAMES)];
    expect(new Set(ids.map((id) => discoveryName(animal(id, 1)))).size).toBe(DISCOVERIES.animal);
    for (const id of ids) expect(discoveryName(animal(id, 1)), id).toMatch(/^[A-Z]/);
    expect(discoveryName(animal('mammothCow', 1))).toBe('Mammoths');
  });

  test('takes all that is in a photo, the best of each herd', () => {
    const all = entriesOf(photo(animal('buck', 1), animal('fawn', 3), { kind: 'landmark', id: 'igloo', stars: 2 }, animal('gone', 3), { kind: 'sky', id: 'moon' }));
    expect(all.map((e) => [e.subject.id, e.main])).toEqual([['fawn', true], ['igloo', false], ['moon', false]]);
    expect(entriesOf({} as Entry['photo'])).toEqual([]);
  });

  test('keeps the photo with more stars, then the main subject, then the newer one', () => {
    expect(isBetter(entry(2), entry(3, { main: false }))).toBe(true);
    expect(isBetter(entry(2, { main: false }), entry(1))).toBe(false);
    expect(isBetter(entry(2), entry(2, { main: false }))).toBe(false);
    expect(isBetter(entry(2, { main: false }), entry(2))).toBe(true);
    expect(isBetter(entry(2), entry(2))).toBe(true);
  });

  test('never replaces a photo that the player chose', () => {
    expect(isBetter(entry(1, { chosen: true }), entry(3))).toBe(false);
  });

  test('never throws when the browser refuses', async () => {
    const store = new PhotoStore(null);
    expect(await store.journal()).toEqual([]);
    expect(await store.discover(photo(animal('fox', 1)), new Blob())).toBeNull();
    expect(await store.shot('animal Foxes')).toBeNull();
    expect(await store.choose({} as never)).toBe(false);
  });
});
