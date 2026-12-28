import { CFG } from '../config';
import { smooth } from './math';
import type { Noise } from './noise';
import type { Air } from './relief';
import type { Waves } from './waves';

/**
 * Air that is not smooth: wide updrafts in storms with sinking air between them, and small bumps, in storms and behind high tops in strong wind.
 * The pattern stays over its place and slowly turns into another, and the wind carries the balloon through it. All of it keeps away from the ground.
 */
export class RoughAir {
  constructor(private readonly noise: Noise, private readonly waves: Waves) {}

  /** How much of a storm blows, 0 to 1. strength = the weather's wind factor. */
  storm(strength: number): number {
    const [none, full] = CFG.roughAir.storm;
    return smooth(none, full, strength);
  }

  /** Share left this many metres above the ground. */
  private clear(above: number): number {
    const [none, full] = CFG.roughAir.low;
    return smooth(none, full, above);
  }

  /** How fast the air of a storm rises or sinks at a place, m/s. */
  draft(x: number, z: number, y: number, above: number, time: number, strength: number): number {
    const { up, down, size, tilt, seconds, edge, ends } = CFG.roughAir.drafts, much = this.storm(strength) * this.clear(above);
    if (!much || y >= ends[1]) return 0;
    const n = this.noise(x / size + y / tilt, z / size + time / seconds);
    return much * (up * smooth(edge[0], edge[1], n) - down * smooth(edge[0], edge[1], -n)) * (1 - smooth(ends[0], ends[1], y));
  }

  /** How bumpy the air behind high tops is, 0 to 1. */
  lee(x: number, z: number, y: number, above: number, time: number, strength: number): number {
    const much = this.clear(above);
    return much && much * this.waves.lee(x, z, y, time, strength);
  }

  /** How bumpy the air is, 0 to 1, whatever makes it so. */
  much(x: number, z: number, y: number, above: number, time: number, strength: number): number {
    const { ends } = CFG.roughAir.drafts, storm = CFG.roughAir.bumps.storm * this.storm(strength) * this.clear(above) * (1 - smooth(ends[0], ends[1], y));
    return Math.max(storm, this.lee(x, z, y, above, time, strength));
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
