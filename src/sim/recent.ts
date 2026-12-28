import { cellKey } from './math';

/** Things that each belong to a square cell of the map, at most one to a cell. find looks for the one of a cell; what it gives is remembered. */
export class CellMap<T extends object> {
  private readonly known: Recent<number, T | null>;
  private i = NaN;
  private j = NaN;
  private near: readonly T[] = [];

  constructor(private readonly size: number, most: number, private readonly find: (a: number, b: number) => T | null) {
    this.known = new Recent(most);
  }

  in(a: number, b: number): T | null {
    return this.known.of(cellKey(a, b), () => this.find(a, b));
  }

  /** Those of the cell a place is in and of the eight around it. */
  around(x: number, z: number): readonly T[] {
    const i = Math.floor(x / this.size), j = Math.floor(z / this.size);
    if (i === this.i && j === this.j) return this.near;
    const near: T[] = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const v = this.in(a, b);
      if (v) near.push(v);
    }
    this.i = i;
    this.j = j;
    return (this.near = near);
  }
}

/**
 * Remembers what was used last: at most this many entries, and always the latest half of them. Kept as two halves: when the newer one is full, the older one
 * is dropped as a whole. Taking out single old entries would get slow in a large Map.
 */
export class Recent<K, V> {
  private newer = new Map<K, V>();
  private older = new Map<K, V>();
  private readonly half: number;

  constructor(most: number) {
    this.half = Math.ceil(most / 2);
  }

  get size(): number {
    return this.newer.size + this.older.size;
  }

  get(key: K): V | undefined {
    const known = this.newer.get(key);
    if (known !== undefined) return known;
    const old = this.older.get(key);
    if (old === undefined) return undefined;
    this.older.delete(key);
    return this.set(key, old);
  }

  /** What is remembered under this key, or else what make gives, remembered from now on. */
  of(key: K, make: () => V): V {
    const known = this.get(key);
    return known === undefined ? this.set(key, make()) : known;
  }

  /** Returns the value, for use in one line. */
  set(key: K, value: V): V {
    if (this.newer.size >= this.half) {
      this.older = this.newer;
      this.newer = new Map();
    }
    this.newer.set(key, value);
    return value;
  }
}
