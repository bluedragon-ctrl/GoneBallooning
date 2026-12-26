import { CFG } from '../config';
import { nightAt } from './aurora';
import { mix, mod, smooth } from './math';
import type { CellRandom } from './random';

/** In which nights, and over which great marshes, the mist is green. Only a sight: it does not move the balloon. */
export class MarshAir {
  constructor(private readonly random: CellRandom) {}

  /** 0 to 1. It changes at noon, when there is no mist, and is nearly always the same all over one marsh. */
  green(time: number, x: number, z: number): number {
    const { level, region } = CFG.marshMist.green, night = nightAt(time), a = x / region, b = z / region, i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j);
    const at = (p: number, q: number) => this.random.cell(i + p, j + q, night);
    return smooth(level[0], level[1], mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v));
  }
}

/** Strength of green mist by the hour, 0 to 1. */
export function greenHour(hour: number): number {
  const { from, full, fading, over } = CFG.marshMist.green, since = (h: number) => mod(h - from, 24), h = since(hour);
  return h >= since(over) ? 0 : smooth(0, since(full), h) * (1 - smooth(since(fading), since(over), h));
}
