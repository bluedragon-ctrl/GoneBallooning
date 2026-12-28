import { normalizeSeed, randomSeed } from '../sim/random';
import { addRecords, noRecords, plainRecords, readRecords, type Records } from '../sim/records';
import { GENERATOR_VERSION, parseSave, toSave, type SaveData } from '../sim/save';
import type { Simulation } from '../sim/simulation';

/** All of the author's pages share one origin, so every key carries the game's name. */
const PREFIX = 'gone-ballooning/';
const SETTING = PREFIX + 'setting/', JOURNEY = PREFIX + 'journey/', UNREADABLE = PREFIX + 'unreadable/', RECORDS = PREFIX + 'records';
const AUTOSAVE_SECONDS = 10;

export interface Journey {
  save: SaveData;
  /** Wall clock, only to know which world was played last. */
  savedAt: number;
}

/** saved, behind = another tab got further in this world, failed = the browser refuses. */
export type SaveResult = 'saved' | 'behind' | 'failed';

/** Touching localStorage can already throw when the browser blocks it. */
export function browserStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** One saved journey per world. Never throws, whatever the browser's storage does. */
export class SaveStore {
  constructor(private readonly storage: Storage | null) {}

  load(seed: string): Journey | null {
    return this.read(JOURNEY + seed);
  }

  /** Without force, a journey that is further along is left alone. */
  write(save: SaveData, force = false): SaveResult {
    if (!this.storage) return 'failed';
    if (!force && (this.load(save.seed)?.save.time ?? 0) > save.time) return 'behind';
    try {
      this.storage.setItem(JOURNEY + save.seed, JSON.stringify({ ...save, savedAt: Date.now() }));
      return 'saved';
    } catch {
      return 'failed';
    }
  }

  /** Every readable journey, last played first. */
  list(): Journey[] {
    const all: Journey[] = [];
    try {
      const { storage } = this;
      for (let i = 0; storage && i < storage.length; i++) {
        const key = storage.key(i)!, journey = key.startsWith(JOURNEY) ? this.read(key) : null;
        if (journey) all.push(journey);
      }
    } catch { /* what was read so far has to do */ }
    return all.sort((a, b) => b.savedAt - a.savedAt);
  }

  /** Moves a damaged save out of the way of new ones, without deleting it. True if there was one. */
  setAsideUnreadable(seed: string): boolean {
    try {
      const text = this.storage?.getItem(JOURNEY + seed);
      if (!text || parseSave(text)) return false;
      this.storage!.setItem(UNREADABLE + seed, text);
      this.storage!.removeItem(JOURNEY + seed);
      return true;
    } catch {
      return false;
    }
  }

  /** A choice of the player that holds in every world. */
  setting(name: string): string | null {
    try {
      return this.storage?.getItem(SETTING + name) ?? null;
    } catch {
      return null;
    }
  }

  keepSetting(name: string, value: string): void {
    try {
      this.storage?.setItem(SETTING + name, value);
    } catch { /* then it holds until the page closes */ }
  }

  /** Of all worlds together. */
  records(): Records {
    try {
      return readRecords(JSON.parse(this.storage?.getItem(RECORDS) ?? 'null'));
    } catch {
      return noRecords();
    }
  }

  /** Another tab may have better ones, and those stay. */
  keepRecords(records: Records): void {
    try {
      const all = this.records();
      addRecords(all, records);
      this.storage?.setItem(RECORDS, JSON.stringify(plainRecords(all)));
    } catch { /* then they hold until the page closes */ }
  }

  private read(key: string): Journey | null {
    try {
      const text = this.storage?.getItem(key), save = text ? parseSave(text) : null;
      if (!save) return null;
      const { savedAt } = save as SaveData & { savedAt?: number };
      return { save, savedAt: typeof savedAt === 'number' ? savedAt : 0 };
    } catch {
      return null;
    }
  }
}

export interface Opening {
  seed: string;
  save?: SaveData;
  /** The saved journey was there but could not be read. */
  unreadable: boolean;
  /** The save comes from another generator version, so the land may differ. */
  landChanged: boolean;
}

/**
 * Which world to open, and where in it:
 * a journey just loaded from a file, else the seed in the address, else the world played last, else a new one.
 * A seed only names a world. If the player has a journey there, it continues.
 */
export function chooseWorld(asked: string | null, fromFile: SaveData | null, store: SaveStore): Opening {
  if (fromFile) store.write(fromFile, true);
  const seed = fromFile?.seed ?? (normalizeSeed(asked ?? '') || store.list()[0]?.save.seed || randomSeed());
  const unreadable = store.setAsideUnreadable(seed), save = fromFile ?? store.load(seed)?.save;
  return { seed, save, unreadable, landChanged: !!save && save.generator !== GENERATOR_VERSION };
}

/** Saves the running journey by itself, and when asked. */
export class Autosave {
  private wait = AUTOSAVE_SECONDS;
  private stopped = false;
  private warned: SaveResult = 'saved';

  /** kept: this world already has a saved journey. alongside: saves what belongs to all worlds. */
  constructor(private readonly sim: Simulation, private readonly store: SaveStore, private kept: boolean, private readonly warn: (problem: SaveResult) => void, private readonly alongside: () => void = () => {}) {}

  update(dt: number): void {
    if ((this.wait -= dt) <= 0) this.auto();
  }

  /** A world that was only looked at leaves no save: a journey begins with the first burn or vent. */
  auto(): void {
    this.wait = AUTOSAVE_SECONDS;
    this.alongside();
    if (this.stopped || (!this.kept && this.sim.balloon.hovering)) return;
    const result = this.store.write(toSave(this.sim));
    if (result === 'saved') this.kept = true;
    else if (result !== this.warned) this.warn(result);
    this.warned = result;
  }

  /** The player asked for it, so it counts even if another tab got further. */
  now(): SaveResult {
    this.alongside();
    const result = this.store.write(toSave(this.sim), true);
    if (result === 'saved') this.kept = true;
    this.warned = result;
    return result;
  }

  /** Call before this world's save is replaced from outside. */
  stop(): void {
    this.stopped = true;
  }
}
