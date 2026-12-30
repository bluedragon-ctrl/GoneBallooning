import { expect, test } from 'vitest';
import { rarityOf, subjectName } from '../src/data/photos';
import { readPhotos, writePhotos } from '../src/ui/photoFile';
import type { Collection, Photo } from '../src/ui/photos';

const blob = (text: string) => new Blob([text], { type: 'image/jpeg' });
const photo = (id: number): Photo => ({ id, seed: 'a', generator: 13, time: id * 10, place: 'Heath', sky: '10:00, clear', x: 1, y: 2, z: 3, yaw: 0, pitch: 0, zoom: 2, subjects: [{ kind: 'animal', id: 'fox', stars: 2 }, { kind: 'sky', id: 'moon' }], favourite: id === 1, thumb: blob('small' + id) });
const entry = (p: Partial<Photo>, id: string) => ({ key: 'x', subject: { kind: 'animal' as const, id, stars: 3 }, main: true, chosen: false, photo: p as Photo });
const all: Collection = { album: [1, 2].map((id) => ({ photo: photo(id), picture: blob('large' + id) })), journal: [{ entry: entry(photo(2), 'fox'), picture: blob('large2') }, { entry: entry(photo(7), 'wolf'), picture: blob('large7') }] };

test('photos and journal come back from a file as they were', async () => {
  const text = (await writePhotos(all)).join(''), back = readPhotos(JSON.parse(text))!;
  expect(back.album.map((a) => ({ ...a.photo, thumb: 0 }))).toEqual(all.album.map((a) => ({ ...a.photo, thumb: 0 })));
  expect(await back.album[1].photo.thumb.text()).toBe('small2');
  expect(await Promise.all(back.journal.map((j) => j.picture.text()))).toEqual(['large2', 'large7']);
  expect(back.journal.map((j) => [j.entry.subject.id, j.entry.photo.id])).toEqual([['fox', 2], ['wolf', 7]]);
  expect(text.split(btoa('large2')).length).toBe(2); // once, not for album and journal each
});

test('files without photos and broken ones do no harm', async () => {
  for (const o of [undefined, null, 5, {}, { album: 1, journal: [] }]) expect(readPhotos(o)).toBeNull();
  const raw = JSON.parse((await writePhotos(all)).join(''));
  raw.album[0].picture = 'https://example.com/a.jpg';
  raw.album.push(null, { id: 3 });
  raw.album[1].subjects.push({ kind: 'animal', id: 'fox', stars: 9 }, 'fox');
  raw.journal.push({ subject: { kind: 'car', id: 'x' }, photo: { id: 2 } }, { subject: { kind: 'animal', id: 'bear' }, photo: { id: 99 } });
  const { album, journal } = readPhotos(raw)!;
  expect(album.map((a) => a.photo.id)).toEqual([2]);
  expect(album[0].photo.subjects).toHaveLength(2);
  expect(journal).toHaveLength(2);
});

test('how rare something is', () => {
  const of = (kind: 'animal' | 'landmark' | 'sky', ...ids: string[]) => ids.map((id) => rarityOf({ kind, id }));
  expect(of('animal', 'fox', 'whiteStag', 'griffin', 'mammothCalf', 'gone')).toEqual(['common', 'rare', 'legendary', 'legendary', 'common']);
  expect(of('landmark', 'windmill', 'igloo', 'palace')).toEqual(['common', 'rare', 'legendary']);
  expect(of('landmark', 'viaduct')).toEqual(['rare']); // no longer in the game, but in older photos
  expect(subjectName({ kind: 'landmark', id: 'viaduct' })).toBe('Viaduct');
  expect(of('sky', 'moon', 'comet', 'hole')).toEqual(['common', 'rare', 'legendary']);
});
