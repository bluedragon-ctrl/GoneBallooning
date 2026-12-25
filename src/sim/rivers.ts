import { CFG } from '../config';
import type { Land } from './land';
import { clamp, mix, smooth, TAU } from './math';
import { createNoise, type Noise } from './noise';
import type { Stream } from './random';
import { Recent } from './recent';
import type { Air } from './relief';

/** One endless river: which family it belongs to, and which of its lines it is. */
export interface River {
  family: number;
  line: number;
}

/** A point on the middle of a river. (dx, dz) is the way it flows, length 1; slope is its climb per metre. */
export interface RiverPoint {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  slope: number;
}

export interface NearRiver extends RiverPoint {
  river: River;
  distance: number;
}

/** Rivers are contour lines of a map that rises at most this much per metre. */
const STEEPEST = 1.8;
/** Mountains around a place lift the rivers there. Radius and number of looks, on a map with points CELL apart. */
const LOOKS = [[0, 1], [350, 6], [750, 8]] as const, LOOKED = 15, CELL = 150, CACHED = 4096;

/**
 * Wind rivers: narrow, fast streams high in the air. Each family is a set of winding lines that all run the same general
 * way and never end, meet or loop; neighbours flow in opposite directions. The two families cross at different heights,
 * so rivers lead towards all four sides. They stay where they are, like places on the map.
 */
export class Rivers {
  private readonly noise: Noise;
  private readonly families: { nx: number; nz: number; shift: number }[];
  private readonly mounts = new Recent<number, number>(CACHED);
  /** Value of the family's map, and its rise in x and z. Filled by measure(). */
  private value = 0;
  private gx = 0;
  private gz = 0;

  constructor(private readonly land: Land, stream: Stream) {
    this.noise = createNoise(stream.rng());
    const a = stream.cell(0, 0) * TAU;
    this.families = CFG.rivers.heights.map((_, i) => ({ nx: Math.cos(a + i * TAU / 4), nz: Math.sin(a + i * TAU / 4), shift: stream.cell(i, 1) }));
  }

  /** Lets rivers take over the air (x, y and z) near their middle. strength is the weather's wind factor. */
  shape(air: Air, x: number, z: number, y: number, strength: number): Air {
    const R = CFG.rivers;
    for (let f = 0; f < this.families.length; f++) {
      const [low, high] = this.reach(f);
      if (y < low || y > high) continue;
      const hold = this.hold(f, x, z, y);
      if (hold <= 0) continue;
      const line = Math.round(this.value), g = Math.hypot(this.gx, this.gz), side = ((this.value - line) * R.spacing) / g;
      const { dx, dz, slope } = this.course(f, line, x, z), speed = Rivers.speed(strength);
      // The air drifts towards the middle, or every bend would throw the balloon out, with nothing the player could do.
      const pull = -R.pull * clamp(side / (R.halfWidth * 0.5), -1, 1);
      air.x = mix(air.x, dx * speed + (this.gx / g) * pull, hold);
      air.y = mix(air.y, slope * speed, hold);
      air.z = mix(air.z, dz * speed + (this.gz / g) * pull, hold);
    }
    return air;
  }

  /** How firmly rivers hold the air at a place: 1 in the middle, 0 outside. */
  at(x: number, z: number, y: number): number {
    let most = 0;
    for (let f = 0; f < this.families.length; f++) {
      const [low, high] = this.reach(f);
      if (y > low && y < high) most = Math.max(most, this.hold(f, x, z, y));
    }
    return most;
  }

  /** Rivers feel the weather less than the free wind does. */
  static speed(strength: number): number {
    return CFG.rivers.speed * mix(1, strength, CFG.rivers.weather);
  }

  /** Rivers up to this far away, nearest first, each at its nearest point. */
  near(x: number, z: number, reach: number): NearRiver[] {
    const out: NearRiver[] = [], span = (reach * STEEPEST) / CFG.rivers.spacing;
    for (let family = 0; family < this.families.length; family++) {
      this.measure(family, x, z);
      const v = this.value;
      for (let line = Math.ceil(v - span); line <= v + span; line++) {
        const river = { family, line };
        let p = this.onto(river, x, z);
        for (let i = 0; i < 12; i++) {
          const along = (x - p.x) * p.dx + (z - p.z) * p.dz;
          p = this.onto(river, p.x + p.dx * along * 0.8, p.z + p.dz * along * 0.8);
        }
        const distance = Math.hypot(p.x - x, p.z - z);
        if (distance <= reach) out.push({ ...p, river, distance });
      }
    }
    return out.sort((a, b) => a.distance - b.distance);
  }

  /** The point this many metres further downstream (or upstream, if negative). Only for short steps. */
  along(river: River, p: RiverPoint, metres: number): RiverPoint {
    return this.onto(river, p.x + p.dx * metres, p.z + p.dz * metres);
  }

  /** Moves a place onto the middle of a river. */
  private onto({ family, line }: River, x: number, z: number): RiverPoint {
    for (let i = 0; i < 8; i++) {
      this.measure(family, x, z);
      const off = (this.value - line) * CFG.rivers.spacing, g2 = this.gx ** 2 + this.gz ** 2;
      if (Math.abs(off) < 0.01) break;
      x -= (this.gx * off) / g2;
      z -= (this.gz * off) / g2;
    }
    return this.course(family, line, x, z);
  }

  /** How a river runs at a place on it. Call measure() for the same place first. */
  private course(f: number, line: number, x: number, z: number): RiverPoint {
    const g = Math.hypot(this.gx, this.gz), flow = line % 2 ? -1 : 1, dx = (-this.gz / g) * flow, dz = (this.gx / g) * flow;
    const y = this.height(f, x, z);
    return { x, y, z, dx, dz, slope: (this.height(f, x + dx * 20, z + dz * 20) - y) / 20 };
  }

  private hold(f: number, x: number, z: number, y: number): number {
    const R = CFG.rivers, F = this.families[f];
    // most places are far from any river, and this tells without measuring the slopes
    const v = this.valueAt(F, f, x, z), off = Math.abs(v - Math.round(v)) * R.spacing;
    if (off > R.halfWidth * STEEPEST) return 0;
    this.measure(f, x, z);
    const side = off / Math.hypot(this.gx, this.gz) / R.halfWidth;
    if (side >= 1) return 0;
    return 1 - smooth(R.core, 1, Math.hypot(side, (y - this.height(f, x, z)) / R.halfHeight));
  }

  private measure(f: number, x: number, z: number): void {
    const F = this.families[f], S = CFG.rivers.spacing;
    this.value = this.valueAt(F, f, x, z);
    this.gx = (this.valueAt(F, f, x + 1, z) - this.value) * S;
    this.gz = (this.valueAt(F, f, x, z + 1) - this.value) * S;
  }

  /** Rivers of a family run where this is a whole number. An even ramp, bent by noise that never makes it level. */
  private valueAt(F: { nx: number; nz: number; shift: number }, f: number, x: number, z: number): number {
    const { bend, bendLength: L, spacing } = CFG.rivers;
    return (x * F.nx + z * F.nz + bend * this.noise(x / L + f * 37.4, z / L + 11.8)) / spacing + F.shift;
  }

  /** Lowest and highest places where the family can blow at all. */
  private reach(f: number): readonly [number, number] {
    const h = CFG.rivers.heights[f], H = CFG.rivers.halfHeight;
    return [h.plain - h.wave - H, Math.max(h.plain + h.wave, h.mountain) + H];
  }

  /** Height of the middle. It rises and falls gently on its way, and passes over mountains. */
  private height(f: number, x: number, z: number): number {
    const h = CFG.rivers.heights[f], L = CFG.rivers.waveLength;
    return mix(h.plain + h.wave * clamp(1.5 * this.noise(x / L + 5.3, z / L + f * 21.7), -1, 1), h.mountain, this.mountains(x, z));
  }

  /** 0 over plains, 1 over mountains, already rising well before them. */
  private mountains(x: number, z: number): number {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), u = smooth(0, 1, x / CELL - i), v = smooth(0, 1, z / CELL - j);
    return mix(mix(this.mountPoint(i, j), this.mountPoint(i + 1, j), u), mix(this.mountPoint(i, j + 1), this.mountPoint(i + 1, j + 1), u), v);
  }

  private mountPoint(i: number, j: number): number {
    const key = i * 2 ** 26 + j; // unique far beyond any real flight
    let m = this.mounts.get(key);
    if (m !== undefined) return m;
    m = 0;
    for (const [r, n] of LOOKS) for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      m += Math.min(1, 6 * this.land.at(i * CELL + Math.cos(a) * r, j * CELL + Math.sin(a) * r).mount) / LOOKED;
    }
    return this.mounts.set(key, m);
  }
}
