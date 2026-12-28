import { CFG } from '../config';
import { dailyShare, type DailyWind } from './dailyWind';
import type { BareLand } from './land';
import { cellKey, mix, smooth } from './math';
import { Recent } from './recent';
import type { Air } from './relief';

/** One point of the map: the way from the lake onto the land. Its length says how surely, before `sure` of CFG.dailyWind.lakes. */
interface Way {
  x: number;
  z: number;
}

const CACHED = 8192;

/**
 * The wind of the shores of large lakes: onto the land by day, out over the water at night. It looks around for water on a coarse map. More of it on one side
 * than on the other makes a shore, so the breeze ends by itself far inland, in the middle of a lake and in narrow arms. Islands do not count.
 * Everything follows from the land, so it needs no randomness of its own.
 */
export class LakeBreeze {
  private readonly water = new Recent<number, number>(4 * CACHED);
  private readonly ways = new Recent<number, Way>(CACHED);
  private readonly here: Way = { x: 0, z: 0 };
  /** Steps on the map to all places looked at for the way, and to those for the size of the lake, which may lie farther apart. */
  private readonly near: readonly (readonly [number, number])[];
  private readonly wide: readonly (readonly [number, number])[];

  constructor(private readonly land: BareLand) {
    const { cell, far, large } = CFG.dailyWind.lakes;
    const disc = (reach: number, step: number) => {
      const n = Math.floor(reach / cell / step), out: [number, number][] = [];
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * step * cell <= reach) out.push([i * step, j * step]);
      return out;
    };
    this.near = disc(far, 1);
    this.wide = disc(large.within, 2);
  }

  /** How far the breeze takes the place of the wind at this hour, 0 to 1. above = metres above the ground or water. */
  share(x: number, z: number, above: number, now: Readonly<DailyWind>, strength: number): number {
    const { sure, reaches } = CFG.dailyWind.lakes;
    if (!now.valley || above >= reaches[1]) return 0;
    const { x: wx, z: wz } = this.at(x, z);
    return smooth(sure[0], sure[1], Math.hypot(wx, wz)) * (1 - smooth(reaches[0], reaches[1], above)) * dailyShare(strength) * Math.abs(now.valley);
  }

  /** Lets the breeze take the place of the level wind, by its share. Rising and sinking air stays as it is. */
  add(air: Air, x: number, z: number, above: number, now: Readonly<DailyWind>, strength: number): void {
    const k = this.share(x, z, above, now, strength);
    if (k <= 0) return;
    const { speed } = CFG.dailyWind.lakes, way = this.at(x, z), v = (now.valley < 0 ? speed.day : -speed.night) / Math.hypot(way.x, way.z);
    air.x = mix(air.x, way.x * v, k);
    air.z = mix(air.z, way.z * v, k);
  }

  /** Blended between the four nearest map points. The result is one reused object. */
  private at(x: number, z: number): Way {
    const { cell } = CFG.dailyWind.lakes, i = Math.floor(x / cell), j = Math.floor(z / cell), u = x / cell - i, v = z / cell - j, { here } = this;
    const a = this.way(i, j), b = this.way(i + 1, j), c = this.way(i, j + 1), d = this.way(i + 1, j + 1);
    here.x = mix(mix(a.x, b.x, u), mix(c.x, d.x, u), v);
    here.z = mix(mix(a.z, b.z, u), mix(c.z, d.z, u), v);
    return here;
  }

  private way(i: number, j: number): Way {
    return this.ways.of(cellKey(i, j), () => {
      let x = 0, z = 0, area = 0;
      for (const [a, b] of this.near) {
        const w = this.waterAt(i + a, j + b) / (Math.hypot(a, b) || 1);
        x -= a * w;
        z -= b * w;
      }
      if (!x && !z) return { x, z };
      const { cell, large } = CFG.dailyWind.lakes;
      for (const [a, b] of this.wide) area += this.waterAt(i + a, j + b) * 4 * cell * cell;
      // a third is what a straight shore gives, so that one has the length 1
      const k = (smooth(large.area[0], large.area[1], area) * Math.PI) / this.near.length;
      return { x: x * k, z: z * k };
    });
  }

  /** Share of large lake at a point of the map. */
  private waterAt(i: number, j: number): number {
    const { cell, shore } = CFG.dailyWind.lakes;
    return this.water.of(cellKey(i, j), () => smooth(shore[0], shore[1], this.land.at(i * cell, j * cell).lake));
  }
}
