import { CFG } from '../config';
import { smooth } from './math';
import type { Noise } from './noise';
import type { Air, Relief } from './relief';
import type { Waves } from './waves';

/**
 * Air that is not smooth: wide updrafts in storms with sinking air between them, small bumps in storms, behind mountain tops and in
 * narrow passes in strong wind, and gusts that sink behind steep slopes.
 * The pattern stays over its place and slowly turns into another, and the wind carries the balloon through it.
 * The bumps keep away from the ground, because the burner cannot answer them. Drafts and gusts reach down to it, where Simulation weakens them like all wind.
 */
export class RoughAir {
  constructor(private readonly noise: Noise, private readonly waves: Waves, private readonly relief: Relief) {}

  /** How much of a storm blows, 0 to 1. strength = the weather's wind factor. */
  storm(strength: number): number {
    const [none, full] = CFG.roughAir.storm;
    return smooth(none, full, strength);
  }

  /** Share of the bumps left this many metres above the ground. */
  private clear(above: number): number {
    const [none, full] = CFG.roughAir.low;
    return smooth(none, full, above);
  }

  /** How fast the air of a storm rises or sinks at a place, m/s. */
  draft(x: number, z: number, y: number, time: number, strength: number): number {
    const { up, down, size, tilt, seconds, edge, ends } = CFG.roughAir.drafts, much = this.storm(strength);
    if (!much || y >= ends[1]) return 0;
    const n = this.noise(x / size + y / tilt, z / size + time / seconds);
    return much * (up * smooth(edge[0], edge[1], n) - down * smooth(edge[0], edge[1], -n)) * (1 - smooth(ends[0], ends[1], y));
  }

  /** How bumpy the air behind high tops is, 0 to 1. */
  lee(x: number, z: number, y: number, above: number, time: number, strength: number): number {
    const much = this.clear(above);
    return much && much * this.waves.lee(x, z, y, time, strength);
  }

  /** How bumpy the land makes the air, 0 to 1: behind tops and in narrow passes. wind = the wind as the land has shaped it. */
  land(x: number, z: number, y: number, wind: Air, time: number, strength: number): number {
    const { near, pass } = CFG.roughAir, above = y - this.relief.ground(x, z), narrow = above > near[0] ? this.relief.pass(x, z, y) : 0;
    return Math.max(this.lee(x, z, y, above, time, strength), narrow && narrow * pass.most * smooth(near[0], near[1], above) * smooth(pass.wind[0], pass.wind[1], Math.hypot(wind.x, wind.z)));
  }

  /** How much faster the air sinks here because of a gust behind a steep slope, m/s, 0 or less. rise = how fast it rises or sinks without. */
  gust(x: number, z: number, y: number, wind: Air, rise: number, time: number): number {
    const { most, spill, size, seconds, edge } = CFG.roughAir.gusts, much = smooth(spill[0], spill[1], this.relief.spill(wind, x, z, y));
    return much && much * smooth(edge[0], edge[1], this.noise(x / size + 11.3, z / size + time / seconds)) * Math.min(0, -most - rise);
  }

  /** How bumpy the air is, 0 to 1, whatever makes it so. */
  much(x: number, z: number, y: number, wind: Air, time: number, strength: number): number {
    const { ends } = CFG.roughAir.drafts, storm = CFG.roughAir.bumps.storm * this.storm(strength) * this.clear(y - this.relief.ground(x, z)) * (1 - smooth(ends[0], ends[1], y));
    return Math.max(storm, this.land(x, z, y, wind, time, strength));
  }

  /** The bumps at a place where the air is so rough: how much faster than the wind it moves to the sides and up, m/s. On average nothing. */
  bump(x: number, z: number, y: number, time: number, much: number, out: Air): Air {
    const { side, up, size, tilt, seconds } = CFG.roughAir.bumps, a = x / size + y / tilt, b = z / size + time / seconds;
    out.x = much && much * side * this.noise(a + 31.7, b);
    out.y = much && much * up * this.noise(a, b + 57.3);
    out.z = much && much * side * this.noise(a + 83.1, b + 19.9);
    return out;
  }
}
