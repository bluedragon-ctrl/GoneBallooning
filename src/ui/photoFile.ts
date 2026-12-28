import type { Subject } from '../data/photos';
import type { Collection, Entry, NewPhoto, Photo } from './photos';

/**
 * Photos and journal inside the file of a journey. Pictures are written as text (base64). A picture of the journal that is
 * also in the album is written only once. What comes from a file is checked, because anyone can have changed it.
 */

const LEAD = 'data:image/jpeg;base64,';
const NUMBERS = ['generator', 'time', 'x', 'y', 'z', 'yaw', 'pitch', 'zoom'] as const, TEXTS = ['seed', 'place', 'sky'] as const, KINDS: readonly string[] = ['animal', 'landmark', 'sky'];
/** Nothing in the game writes longer names than this. */
const LONGEST = 200;

async function toText(picture: Blob): Promise<string> {
  const bytes = new Uint8Array(await picture.arrayBuffer()), step = 0x8000;
  let text = '';
  for (let i = 0; i < bytes.length; i += step) text += String.fromCharCode(...bytes.subarray(i, i + step));
  return LEAD + btoa(text);
}

function toPicture(text: unknown): Blob | null {
  if (typeof text !== 'string' || !text.startsWith(LEAD)) return null;
  try {
    return new Blob([Uint8Array.from(atob(text.slice(LEAD.length)), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

/** The text in parts, because all in one could be too long for the browser. */
export async function writePhotos({ album, journal }: Collection): Promise<string[]> {
  const parts = ['{"album": ['], there = new Set(album.map((a) => a.photo.id));
  for (const [i, { photo, picture }] of album.entries()) parts.push(i ? ',\n' : '\n', JSON.stringify({ ...photo, thumb: await toText(photo.thumb), picture: await toText(picture) }));
  parts.push('],\n"journal": [');
  for (const [i, { entry, picture }] of journal.entries()) {
    const { photo } = entry, twice = photo.id !== undefined && there.has(photo.id);
    parts.push(i ? ',\n' : '\n', JSON.stringify({ ...entry, photo: twice ? { id: photo.id } : { ...photo, thumb: await toText(photo.thumb), picture: await toText(picture) } }));
  }
  parts.push(']}');
  return parts;
}

type Loose = Record<string, unknown>;
const isObject = (o: unknown): o is Loose => typeof o === 'object' && o !== null;
const isId = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;

function readSubject(o: unknown): Subject | null {
  if (!isObject(o) || !KINDS.includes(o.kind as string) || typeof o.id !== 'string' || o.id.length > LONGEST) return null;
  const { stars, place } = o;
  if (stars !== undefined && ![1, 2, 3].includes(stars as number)) return null;
  return { kind: o.kind as Subject['kind'], id: o.id, ...(stars ? { stars: stars as number } : {}), ...(typeof place === 'string' && place.length <= LONGEST ? { place } : {}) };
}

function readPhoto(o: unknown): { photo: NewPhoto; picture: Blob } | null {
  if (!isObject(o) || !NUMBERS.every((k) => Number.isFinite(o[k])) || !TEXTS.every((k) => typeof o[k] === 'string' && (o[k] as string).length <= LONGEST)) return null;
  const thumb = toPicture(o.thumb), picture = toPicture(o.picture);
  if (!thumb || !picture) return null;
  const subjects = Array.isArray(o.subjects) ? o.subjects.flatMap((s) => readSubject(s) ?? []) : undefined;
  return { photo: { ...(Object.fromEntries([...NUMBERS, ...TEXTS].map((k) => [k, o[k]])) as unknown as Omit<NewPhoto, 'thumb'>), ...(subjects ? { subjects } : {}), thumb }, picture };
}

/** What a file holds, without anything that is broken. Null if it has no photos at all, like older files. */
export function readPhotos(o: unknown): Collection | null {
  if (!isObject(o) || !Array.isArray(o.album) || !Array.isArray(o.journal)) return null;
  const byId = new Map<number, { photo: Photo; picture: Blob }>();
  for (const a of o.album) {
    const read = readPhoto(a), id = isObject(a) ? a.id : null;
    if (read && isId(id)) byId.set(id, { photo: { ...read.photo, id, favourite: (a as Loose).favourite === true }, picture: read.picture });
  }
  const journal = o.journal.flatMap((e): Collection['journal'] => {
    if (!isObject(e) || !isObject(e.photo)) return [];
    const subject = readSubject(e.subject), id = isId(e.photo.id) ? e.photo.id : undefined, own = e.photo.picture === undefined ? undefined : readPhoto(e.photo), from = own ?? (id === undefined ? undefined : byId.get(id));
    if (!subject || !from) return [];
    const entry: Entry = { key: '', subject, main: e.main === true, chosen: e.chosen === true, photo: { ...from.photo, ...(id === undefined ? {} : { id }) } };
    return [{ entry, picture: from.picture }];
  });
  return { album: [...byId.values()].sort((a, b) => a.photo.id - b.photo.id), journal };
}
