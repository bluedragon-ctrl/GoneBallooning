import { CFG } from '../config';
import type { Subject } from '../data/photos';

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

const NAME = 'gone-ballooning/photos', ABOUT = 'about', PICTURES = 'pictures';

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
    return this.change(async (about, pictures) => {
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
    return (await this.change((about) => done<Photo[]>(about.getAll()), 'readonly'))?.reverse() ?? [];
  }

  async picture(id: number): Promise<Blob | null> {
    return (await this.change((_, pictures) => done<Blob | undefined>(pictures.get(id)), 'readonly')) ?? null;
  }

  async favour(id: number, favourite: boolean): Promise<boolean> {
    return (await this.change(async (about) => {
      const photo = await done<Photo | undefined>(about.get(id));
      if (photo) about.put({ ...photo, favourite });
      return !!photo;
    })) ?? false;
  }

  async remove(id: number): Promise<boolean> {
    return (await this.change(async (about, pictures) => {
      about.delete(id);
      pictures.delete(id);
      return true;
    })) ?? false;
  }

  /** All of it happens, or nothing. */
  private async change<T>(work: (about: IDBObjectStore, pictures: IDBObjectStore) => Promise<T>, mode: IDBTransactionMode = 'readwrite'): Promise<T | null> {
    try {
      const t = (await this.open()).transaction([ABOUT, PICTURES], mode);
      const end = new Promise<void>((yes, no) => {
        t.oncomplete = () => yes();
        t.onabort = () => no(t.error);
      });
      const [result] = await Promise.all([work(t.objectStore(ABOUT), t.objectStore(PICTURES)), end]);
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
      const r = this.factory.open(NAME, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore(ABOUT, { keyPath: 'id', autoIncrement: true });
        r.result.createObjectStore(PICTURES);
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
