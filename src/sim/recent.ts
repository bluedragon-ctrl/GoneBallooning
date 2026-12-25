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
