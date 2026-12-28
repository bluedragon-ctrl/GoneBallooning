import { CFG } from '../config';
import { discoveryName, familyOf, type Subject } from '../data/photos';

/** What the album knows about a photo. The picture itself lies apart, so that a list of photos needs little memory. */
export interface Photo {
  /** Counts up, so a higher one is newer. */
  id: number;
  seed: string;
  /** Version of the generator that made the land. */
  generator: number;
  /** sim.time when it was taken. */
  time: number;
  place: string;
  /** Hour and weather in words. */
  sky: string;
  /** Where the camera was in the world and the way it looked, radians. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  zoom: number;
  /** What the game recognised in it, the most striking first. Photos taken before it could do so have none. */
  subjects?: readonly Subject[];
  favourite: boolean;
  thumb: Blob;
}
export type NewPhoto = Omit<Photo, 'id' | 'favourite'>;

/** A discovery in the journal, with its best photo. The same for all worlds (decided by the user). */
export interface Entry {
  /** Which discovery, see entryKey(). */
  key: string;
  /** What of it is in the photo, for example the fawn among the deer. */
  subject: Subject;
  /** Whether the photo is named after it. */
  main: boolean;
  /** The player picked this photo, so no other takes its place by itself. */
  chosen: boolean;
  /** A copy, which stays when the album lets the photo go. Its id only if the album ever had it. */
  photo: NewPhoto & { id?: number };
}

export const entryKey = (s: Pick<Subject, 'kind' | 'id'>): string => (s.kind === 'animal' ? `animal ${familyOf(s)}` : familyOf(s));

/** What a photo has for the journal: of each discovery the best, with the main subject first. */
export function entriesOf(photo: Entry['photo']): Entry[] {
  const out = new Map<string, Entry>(), known = (photo.subjects ?? []).filter((s) => discoveryName(s));
  known.forEach((subject, i) => {
    const key = entryKey(subject), old = out.get(key);
    if (!old) out.set(key, { key, subject, main: i === 0, chosen: false, photo });
    else if ((subject.stars ?? 0) > (old.subject.stars ?? 0)) old.subject = subject;
  });
  return [...out.values()];
}

/** Whether a newer photo takes the place of the one in the journal: more stars, then being the main subject, then being newer (decided by the user). */
export function isBetter(old: Entry, now: Entry): boolean {
  if (old.chosen) return false;
  const more = (now.subject.stars ?? 0) - (old.subject.stars ?? 0);
  return more !== 0 ? more > 0 : now.main || !old.main;
}

export interface Collection { album: { photo: Photo; picture: Blob }[]; journal: { entry: Entry; picture: Blob }[] }
/** No two photos are taken at the same moment, place and aim. */
const sameAs = (p: NewPhoto) => [p.seed, p.time, p.x, p.y, p.z, p.yaw, p.pitch, p.zoom].join(' ');

/** Which photos have to go: the oldest that are more than the album keeps. Favourites always stay and do not count. */
export const tooMany = (all: readonly Pick<Photo, 'id' | 'favourite'>[], keeps: number = CFG.camera.keeps): number[] =>
  all.filter((p) => !p.favourite).map((p) => p.id).sort((a, b) => b - a).slice(keeps);

/** Touching it can already throw when the browser blocks storage. */
export function browserDatabase(): IDBFactory | null {
  try {
    return indexedDB;
  } catch {
    return null;
  }
}

const NAME = 'gone-ballooning/photos', ABOUT = 'about', PICTURES = 'pictures', JOURNAL = 'journal', SHOTS = 'journal pictures', STORES = [ABOUT, PICTURES, JOURNAL, SHOTS];
/** Stands among the pictures of the journal once it has the photos from before there was one. */
const FILLED = 'filled';
interface Stores { about: IDBObjectStore; pictures: IDBObjectStore; journal: IDBObjectStore; shots: IDBObjectStore }

const done = <T>(r: IDBRequest<T>) => new Promise<T>((yes, no) => {
  r.onsuccess = () => yes(r.result);
  r.onerror = () => no(r.error);
});

/**
 * Photos of all worlds, in the browser's database, because the storage of the journeys has room for only a few megabytes.
 * Like SaveStore it never throws: what the browser refuses comes back as null, false or an empty list.
 */
export class PhotoStore {
  private db: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory | null) {}

  /** Null if the browser does not keep it, for example because there is no room. */
  add(photo: NewPhoto, picture: Blob): Promise<Photo | null> {
    return this.change(async ({ about, pictures }) => {
      const kept = { ...photo, favourite: false }, id = (await done(about.add(kept))) as number;
      pictures.put(picture, id);
      for (const old of tooMany(await done(about.getAll()))) {
        about.delete(old);
        pictures.delete(old);
      }
      return { ...kept, id };
    });
  }

  /** Newest first. */
  async list(): Promise<Photo[]> {
    return (await this.change(({ about }) => done<Photo[]>(about.getAll()), 'readonly'))?.reverse() ?? [];
  }

  async picture(id: number): Promise<Blob | null> {
    return (await this.change(({ pictures }) => done<Blob | undefined>(pictures.get(id)), 'readonly')) ?? null;
  }

  async favour(id: number, favourite: boolean): Promise<boolean> {
    return (await this.change(async ({ about }) => {
      const photo = await done<Photo | undefined>(about.get(id));
      if (photo) about.put({ ...photo, favourite });
      return !!photo;
    })) ?? false;
  }

  async remove(id: number): Promise<boolean> {
    return (await this.change(async ({ about, pictures }) => {
      about.delete(id);
      pictures.delete(id);
      return true;
    })) ?? false;
  }

  /** Writes what is in a photo into the journal, and returns what was not in it before. Null if the browser does not keep it. */
  discover(photo: Entry['photo'], picture: Blob): Promise<Entry[] | null> {
    return this.change(async (stores) => {
      await this.fill(stores, photo.id);
      return this.enter(stores, photo, picture);
    });
  }

  /** All discoveries of all worlds. */
  async journal(): Promise<Entry[]> {
    return (await this.change(async (stores) => {
      await this.fill(stores);
      return done<Entry[]>(stores.journal.getAll());
    })) ?? [];
  }

  /** The large picture of a discovery. */
  async shot(key: string): Promise<Blob | null> {
    return (await this.change(({ shots }) => done<Blob | undefined>(shots.get(key)), 'readonly')) ?? null;
  }

  /** The journal shows this photo for its main subject from now on. */
  async choose(photo: Photo): Promise<boolean> {
    return (await this.change(async ({ pictures, journal, shots }) => {
      const [entry] = entriesOf(photo), picture = await done<Blob | undefined>(pictures.get(photo.id));
      if (!entry || !picture) return false;
      journal.put({ ...entry, chosen: true });
      shots.put(picture, entry.key);
      return true;
    })) ?? false;
  }

  /** All there is, for a file: photos of the album, oldest first, and the journal, each with its picture. */
  async all(): Promise<Collection> {
    return (await this.change(async (stores) => {
      await this.fill(stores);
      const { about, pictures, journal, shots } = stores, out: Collection = { album: [], journal: [] };
      for (const photo of await done<Photo[]>(about.getAll())) {
        const picture = await done<Blob | undefined>(pictures.get(photo.id));
        if (picture) out.album.push({ photo, picture });
      }
      for (const entry of await done<Entry[]>(journal.getAll())) {
        const picture = await done<Blob | undefined>(shots.get(entry.key));
        if (picture) out.journal.push({ entry, picture });
      }
      return out;
    })) ?? { album: [], journal: [] };
  }

  /**
   * Adds what a file holds, and takes nothing away: photos that are already there are left out, and of two photos of a
   * discovery the better stays. Returns how many are new, or null if the browser has no room; then nothing is added.
   */
  addAll({ album, journal: found }: Collection): Promise<{ photos: number; discoveries: number } | null> {
    return this.change(async (stores) => {
      await this.fill(stores);
      const { about, pictures, journal, shots } = stores, have = new Map((await done<Photo[]>(about.getAll())).map((p) => [sameAs(p), p.id])), ids = new Map<number, number>();
      let photos = 0, discoveries = 0;
      for (const { photo: { id, ...photo }, picture } of album) {
        let mine = have.get(sameAs(photo));
        if (mine === undefined) {
          mine = (await done(about.add(photo))) as number;
          pictures.put(picture, mine);
          have.set(sameAs(photo), mine);
          photos++;
        }
        ids.set(id, mine);
      }
      for (const { entry, picture } of found) {
        const { id, ...photo } = entry.photo, now: Entry = { ...entry, key: entryKey(entry.subject), photo }, mine = id === undefined ? undefined : ids.get(id), old = await done<Entry | undefined>(journal.get(now.key));
        if (mine !== undefined) now.photo.id = mine;
        if (!old) discoveries++;
        else if (isBetter(now, old) || !isBetter(old, now)) continue;
        journal.put(now);
        shots.put(picture, now.key);
      }
      return { photos, discoveries };
    });
  }

  private async enter({ journal, shots }: Stores, photo: Entry['photo'], picture: Blob): Promise<Entry[]> {
    const fresh: Entry[] = [];
    for (const now of entriesOf(photo)) {
      const old = await done<Entry | undefined>(journal.get(now.key));
      if (!old) fresh.push(now);
      else if (!isBetter(old, now)) continue;
      journal.put(now);
      shots.put(picture, now.key);
    }
    return fresh;
  }

  /** Once: photos taken before there was a journal. `but` is one that is only now being entered. */
  private async fill(stores: Stores, but?: number): Promise<void> {
    const { about, pictures, shots } = stores;
    if (await done(shots.get(FILLED))) return;
    for (const photo of await done<Photo[]>(about.getAll())) {
      if (!photo.subjects?.length || photo.id === but) continue;
      const picture = await done<Blob | undefined>(pictures.get(photo.id));
      if (picture) await this.enter(stores, photo, picture);
    }
    shots.put(true, FILLED);
  }

  /** All of it happens, or nothing. */
  private async change<T>(work: (stores: Stores) => Promise<T>, mode: IDBTransactionMode = 'readwrite'): Promise<T | null> {
    try {
      const t = (await this.open()).transaction(STORES, mode), [about, pictures, journal, shots] = STORES.map((name) => t.objectStore(name));
      const end = new Promise<void>((yes, no) => {
        t.oncomplete = () => yes();
        t.onabort = () => no(t.error);
      });
      const [result] = await Promise.all([work({ about, pictures, journal, shots }), end]);
      return result;
    } catch {
      return null;
    }
  }

  private open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    const forget = () => { this.db = null; };
    this.db = new Promise((yes, no) => {
      if (!this.factory) return no(new Error('no database'));
      const r = this.factory.open(NAME, 2);
      r.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion < 1) {
          r.result.createObjectStore(ABOUT, { keyPath: 'id', autoIncrement: true });
          r.result.createObjectStore(PICTURES);
        }
        r.result.createObjectStore(JOURNAL, { keyPath: 'key' });
        r.result.createObjectStore(SHOTS);
      };
      r.onsuccess = () => {
        const db = r.result;
        db.onclose = forget;
        db.onversionchange = () => { // a newer version of the game in another tab
          db.close();
          forget();
        };
        yes(db);
      };
      r.onerror = () => no(r.error);
    });
    this.db.catch(forget); // the next photo tries again
    return this.db;
  }
}
