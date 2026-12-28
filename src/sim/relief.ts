import { CFG } from '../config';
import type { GroundAir } from '../data/biomes';
import { dailyShare, flatSpeed, type DailyWind } from './dailyWind';
import type { Land } from './land';
import { clamp, mix, smooth, TAU } from './math';
import { Recent } from './recent';
import type { Sun } from './sun';

/** Moving air. y is up. */
export interface Air {
  x: number;
  y: number;
  z: number;
}

/** What one map point stores: ground, slope x, slope z, valley direction (two numbers, their length is its strength), depth, narrowness, how far it is a top, how it warms the air, wind low above it, the way down the valley (x and z, their length says how surely). */
const SIZE = 12;
/** Ground that is all the same, like a meadow. */
const PLAIN: GroundAir = { warms: 1, wind: 1 };
const DIRECTIONS = 8;
const CACHED = 8192;

/**
 * The shape of the land as the wind feels it: valleys turn the wind along them, narrow ones speed it up,
 * and slopes send it up or down. Slopes that face the sun also warm the air, which then rises. What grows on the ground slows the
 * wind low above it, and on tops it blows faster. Everything follows from the land, so it needs no randomness of its own.
 */
export class Relief {
  private readonly points = new Recent<number, Float32Array>(CACHED);
  /** What at() gave last, and where: the parts of one wind all ask for the same place. */
  private readonly here = new Float32Array(SIZE);
  private hereX = NaN;
  private hereZ = NaN;

  constructor(private readonly land: Land, private readonly kind: (x: number, z: number) => GroundAir = () => PLAIN) {}

  /** Changes a free wind (x and z of air) into the wind that blows at this place, and sets its rise. overGround() comes on top. */
  shape(air: Air, x: number, z: number, y: number, sun: Sun): Air {
    const R = CFG.relief, [ground, slopeX, slopeZ, tx, tz, depth, narrow, , warms] = this.at(x, z), above = Math.max(0, y - ground);
    const inside = Math.min(1, Math.hypot(tx, tz)) * (1 - smooth(0.7 * depth, 1.5 * depth + 20, above));
    const speed = Math.hypot(air.x, air.z);
    if (inside > 0.001 && speed > 0.001) {
      const a = Math.atan2(tz, tx) / 2, ax = Math.cos(a), az = Math.sin(a), c = (air.x * ax + air.z * az) / speed;
      // A slanting wind turns into the valley and keeps most of its speed; one straight across leaves the valley calm.
      const along = speed * c * Math.sqrt((1 + R.calm) / (c * c + R.calm)) * (1 + R.pass * narrow), k = R.follow * inside;
      air.x = mix(air.x, ax * along, k);
      air.z = mix(air.z, az * along, k);
    }
    const steep = smooth(R.gentle, R.steep, Math.hypot(slopeX, slopeZ)) * (1 - smooth(R.liftFull, R.liftNone, above));
    const rise = (air.x * slopeX + air.z * slopeZ) * steep;
    air.y = clamp(rise * (rise > 0 ? R.lift : R.sink), -R.maxSink, R.maxLift) + this.warm(slopeX, slopeZ, above, warms, sun);
    return air;
  }

  /** How far the night and day wind takes the place of the wind at a place at this hour, 0 to 1: less while it begins and fades, nothing between the two. The place has to lie in a valley with one end lower than the other. */
  daily(x: number, z: number, y: number, now: DailyWind, strength: number): number {
    const at = this.at(x, z), { reaches, higher, ends } = CFG.dailyWind.valleys, top = Math.max(reaches, at[5]) * mix(1, higher, now.day);
    return Math.min(1, Math.hypot(at[10], at[11])) * (1 - smooth(top, ends * top, y - at[0])) * dailyShare(strength) * Math.abs(now.valley);
  }

  /** How many times as fast the hour makes the level wind outside valleys. Tops keep a wind of their own. gust = -1 to 1. */
  overHour(x: number, z: number, y: number, now: DailyWind, strength: number, gust = 0): number {
    if (!now.valley) return 1;
    const above = Math.max(0, y - this.at(x, z)[0]);
    return mix(1, flatSpeed(above, now, gust), dailyShare(strength) * (1 - this.overTop(x, z, y)));
  }

  /** Adds the night or day wind to what shape() made. In valleys it replaces the level wind, which comes back in the hours between the two, so that the clock never takes the wind away; on open slopes it comes on top. Rising and sinking air stays as it is. */
  addDaily(air: Air, x: number, z: number, y: number, now: DailyWind, strength: number): Air {
    const at = this.at(x, z), { valleys: V, slopes: S } = CFG.dailyWind, k = this.daily(x, z, y, now, strength);
    const slope = Math.hypot(at[1], at[2]);
    if (slope > S.steep[0]) {
      const v = (S.speed * now.slope * smooth(S.steep[0], S.steep[1], slope) * (1 - smooth(S.reaches[0], S.reaches[1], y - at[0])) * dailyShare(strength)) / slope;
      air.x -= at[1] * v;
      air.z -= at[2] * v;
    }
    if (k > 0.001) {
      const v = ((now.valley < 0 ? -V.day : 1) * mix(V.speed[0], V.speed[1], smooth(V.depth[0], V.depth[1], at[5])) * (1 + CFG.relief.pass * at[6])) / Math.hypot(at[10], at[11]);
      air.x = mix(air.x, at[10] * v, k);
      air.z = mix(air.z, at[11] * v, k);
    }
    return air;
  }

  /** How many times as fast the level wind blows because of the ground below: slower low over trees, faster low over open land. */
  overGround(x: number, z: number, y: number): number {
    const at = this.at(x, z), { low } = CFG.ground;
    return mix(at[9], 1, smooth(low[0], low[1], y - at[0]));
  }

  /** How much of a top is below, 0 to 1. The wind is faster there, also up and down, by this part of CFG.ground.tops.faster. */
  overTop(x: number, z: number, y: number): number {
    const at = this.at(x, z), { reaches } = CFG.ground.tops;
    return at[7] * (1 - smooth(reaches[0], reaches[1], y - at[0]));
  }

  /** The ground as this map knows it, a few metres off between its points. */
  ground(x: number, z: number): number {
    return this.at(x, z)[0];
  }

  /** How narrow the pass is that this place lies in, 0 to 1. */
  pass(x: number, z: number, y: number): number {
    const at = this.at(x, z), depth = at[5];
    return at[6] * (1 - smooth(0.7 * depth, 1.5 * depth + 20, y - at[0]));
  }

  /** How fast this wind runs down the slope below, m/s, 0 where it blows up one. It fades with height like slope lift. */
  spill(wind: Air, x: number, z: number, y: number): number {
    const R = CFG.relief, at = this.at(x, z), slopeX = at[1], slopeZ = at[2];
    return Math.max(0, -(wind.x * slopeX + wind.z * slopeZ)) * smooth(R.gentle, R.steep, Math.hypot(slopeX, slopeZ)) * (1 - smooth(R.liftFull, R.liftNone, y - at[0]));
  }

  /** How fast sun-warmed air rises at a place, m/s. Never sinks. */
  sunLift(x: number, z: number, y: number, sun: Sun): number {
    const [ground, slopeX, slopeZ, , , , , , warms] = this.at(x, z);
    return this.warm(slopeX, slopeZ, Math.max(0, y - ground), warms, sun);
  }

  /** The stronger the sun, the faster and the higher the air rises. Ground that warms well needs less of a slope for the most. */
  private warm(slopeX: number, slopeZ: number, above: number, warms: number, sun: Sun): number {
    const S = CFG.sunLift, slope = Math.hypot(slopeX, slopeZ);
    if (sun.power <= 0 || slope <= S.gentle) return 0;
    const facing = smooth(-0.2, 0.7, -(slopeX * sun.x + slopeZ * sun.z) / slope), top = mix(S.low, S.high, sun.power);
    return S.most * sun.power * facing * Math.min(1, warms * smooth(S.gentle, S.steep, slope)) * (1 - smooth(0.3 * top, top, above));
  }

  /** Blended between the four nearest map points. The result is one reused array. */
  private at(x: number, z: number): Float32Array {
    if (x === this.hereX && z === this.hereZ) return this.here;
    const S = CFG.relief.cell, i = Math.floor(x / S), j = Math.floor(z / S), u = x / S - i, v = z / S - j, { here } = this;
    const a = this.point(i, j), b = this.point(i + 1, j), c = this.point(i, j + 1), d = this.point(i + 1, j + 1);
    for (let k = 0; k < SIZE; k++) here[k] = mix(mix(a[k], b[k], u), mix(c[k], d[k], u), v);
    this.hereX = x;
    this.hereZ = z;
    return here;
  }

  private point(i: number, j: number): Float32Array {
    const key = i * 2 ** 26 + j; // unique far beyond any real flight
    return this.points.get(key) ?? this.points.set(key, this.measure(i * CFG.relief.cell, j * CFG.relief.cell));
  }

  private measure(x: number, z: number): Float32Array {
    const { warms, wind } = this.kind(x, z), { rise } = CFG.ground.tops;
    const ground = this.land.surface(x, z), [near, wide] = CFG.relief.rings.map((r) => this.ring(x, z, r, ground));
    let tx = near.tx + wide.tx, tz = near.tz + wide.tz;
    const long = Math.max(1, Math.hypot(tx, tz));
    tx /= long;
    tz /= long;
    const down = this.down(x, z, tx, tz);
    return Float32Array.of(ground, near.slopeX, near.slopeZ, tx, tz, Math.max(near.walls, wide.walls, 0), smooth(12, 40, near.walls) * Math.hypot(near.tx, near.tz),
      smooth(rise[0], rise[1], ground - wide.mean), warms, wind, down.x, down.z);
  }

  /** The way down a valley that runs along tx and tz (doubled angles). Its length is the strength of the valley, less where both ends are about as low, so it passes through 0 where it turns round. */
  private down(x: number, z: number, tx: number, tz: number): { x: number; z: number } {
    const { floor, lie, share, drop } = CFG.dailyWind.valleys, strong = Math.hypot(tx, tz);
    if (strong < 0.02) return { x: 0, z: 0 };
    const way = Math.atan2(tz, tx) / 2;
    const look = (a: number, wide: number, r: number) => [-wide, 0, wide].map((d) => this.land.surface(x + Math.cos(a + d) * r, z + Math.sin(a + d) * r));
    const low = (a: number) => Math.min(...look(a, 0.45, floor)), mean = (a: number) => look(a, 0.8, lie).reduce((sum, h) => sum + h / 3, 0);
    const falls = low(way + Math.PI) - low(way) + share * (mean(way + Math.PI) - mean(way));
    const k = strong * Math.sign(falls) * smooth(drop[0], drop[1], Math.abs(falls));
    return { x: Math.cos(way) * k, z: Math.sin(way) * k };
  }

  /** Looks around in a circle. Two high sides facing each other, with lower ways out between them, make a valley. */
  private ring(x: number, z: number, r: number, ground: number) {
    let mean = 0, slopeX = 0, slopeZ = 0, c2 = 0, s2 = 0;
    for (let i = 0; i < DIRECTIONS; i++) {
      const a = (i / DIRECTIONS) * TAU, h = this.land.surface(x + Math.cos(a) * r, z + Math.sin(a) * r) / DIRECTIONS;
      mean += h;
      slopeX += (2 * h * Math.cos(a)) / r;
      slopeZ += (2 * h * Math.sin(a)) / r;
      c2 += 2 * h * Math.cos(2 * a);
      s2 += 2 * h * Math.sin(2 * a);
    }
    const sided = Math.hypot(c2, s2), walls = mean + sided - ground;
    const strength = walls > 0 ? smooth(6, 30, walls) * smooth(0.12, 0.4, sided / walls) : 0;
    // the valley runs at right angles to its walls, which in doubled angles is the opposite direction
    return { mean, slopeX, slopeZ, walls, tx: sided ? (-c2 / sided) * strength : 0, tz: sided ? (-s2 / sided) * strength : 0 };
  }
}
