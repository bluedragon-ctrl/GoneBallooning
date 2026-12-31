import { mix } from './math';

/** A source of numbers from 0 to 1. */
export type Rng = () => number;

export function mulberry(s: number): Rng {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number between least and most. */
export const between = ([least, most]: readonly [number, number], r: Rng) => mix(least, most, r());

const scramble = (h: number) => {
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return h ^ (h >>> 16);
};

function hashText(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return scramble(h) >>> 0;
}

export interface CellRandom {
  /** 0 to 1, always the same for the same cell and k. */
  cell(i: number, j: number, k?: number): number;
}

/**
 * One named source of randomness in a world. Each system has its own, so drawing
 * more numbers in one never changes another.
 */
export class Stream implements CellRandom {
  readonly seed: number;
  constructor(worldSeed: string, name: string) {
    this.seed = hashText(`${name}/${worldSeed}`);
  }
  hash(i: number, j = 0, k = 0): number {
    let h = scramble(this.seed ^ Math.imul(i, 374761393));
    h = scramble(h ^ Math.imul(j, 668265263));
    return scramble(h ^ Math.imul(k + 1, 1274126177)) >>> 0;
  }
  cell(i: number, j: number, k = 0): number {
    return this.hash(i, j, k) / 4294967296;
  }
  /** A fresh sequence for the whole stream. */
  rng(): Rng {
    return mulberry(this.seed);
  }
  /** A fresh sequence for one cell. */
  rngAt(i: number, j: number, k = 0): Rng {
    return mulberry(this.hash(i, j, k));
  }
}

/** Always the same number from 0 to 1 for the same n and k, without a pattern. For looks and sounds only; the world uses streams. */
export function fixedChance(n: number, k: number): number {
  const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Draws one number and picks by it: the index of one of these shares, each as likely as it is large, or -1 if all are 0. */
export function pickBy(shares: readonly number[], r: Rng): number {
  let q = r() * shares.reduce((sum, v) => sum + v, 0);
  return shares.findIndex((v) => v > 0 && (q -= v) <= 0);
}

/** Seeds may be numbers or text. Case and outer spaces do not matter, so they are easy to share. */
export const normalizeSeed = (seed: string | number) => String(seed).trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 40);

export const randomSeed = () => String(100000 + Math.floor(Math.random() * 900000));
