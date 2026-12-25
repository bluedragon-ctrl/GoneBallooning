import { CFG } from '../config';
import { BIOMES } from '../data/biomes';
import { mix, mod, smooth } from './math';
import type { CellRandom } from './random';
import { DAY_SECONDS, hourAt } from './time';

/** Nights are counted from noon to noon, so one night keeps its number past midnight. The first is 0. */
export const nightAt = (time: number) => Math.floor((CFG.time.startHour - 12 + (time / DAY_SECONDS) * 24) / 24);

/** Northern lights: on which nights, how strong, and over which land. Only a sight. */
export class Aurora {
  constructor(private readonly random: CellRandom) {}

  /** How strong they are at their best on a night, 0 on most. */
  strengthOf(night: number): number {
    const { odds, faint, strong, rare } = CFG.aurora;
    return this.random.cell(night, 0) < odds ? mix(faint, strong, this.random.cell(night, 1) ** rare) : 0;
  }

  /** Strength under an open sky over land with this northerliness, see northOf(). */
  at(time: number, north: number): number {
    const { from, full, fading, over, south } = CFG.aurora, since = (h: number) => mod(h - from, 24), h = since(hourAt(time));
    if (h >= since(over)) return 0;
    return Math.max(0, this.strengthOf(nightAt(time)) - south * (1 - north)) * smooth(0, since(full), h) * (1 - smooth(since(fading), since(over), h));
  }
}

/** 1 in cold land and already near its edge, 0 in warm. shares = how much of each large biome a place has. */
export const northOf = (shares: ArrayLike<number>) => Math.min(1, 1.35 * BIOMES.reduce((sum, b, i) => sum + (b.north ?? 0) * shares[i], 0));
