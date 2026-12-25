import { CFG } from '../config';
import type { Land } from './land';
import { clamp, mix, smooth, TAU } from './math';
import type { Sun } from './sun';

/** Moving air. y is up. */
export interface Air {
  x: number;
  y: number;
  z: number;
}

/** What one map point stores: ground, slope x, slope z, valley direction (two numbers, their length is its strength), depth, narrowness. */
const SIZE = 7;
const DIRECTIONS = 8;
const CACHED = 8192;

/**
 * The shape of the land as the wind feels it: valleys turn the wind along them, narrow ones speed it up,
 * and slopes send it up or down. Slopes that face the sun also warm the air, which then rises. Everything follows from the land, so it needs no randomness of its own.
 */
export class Relief {
  private readonly points = new Map<number, Float32Array>();
  private readonly here = new Float32Array(SIZE);

  constructor(private readonly land: Land) {}

  /** Changes a free wind (x and z of air) into the wind that blows at this place, and sets its rise. */
  shape(air: Air, x: number, z: number, y: number, sun: Sun): Air {
    const R = CFG.relief, [ground, slopeX, slopeZ, tx, tz, depth, narrow] = this.at(x, z), above = Math.max(0, y - ground);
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
    air.y = clamp(rise * (rise > 0 ? R.lift : R.sink), -R.maxSink, R.maxLift) + this.warm(slopeX, slopeZ, above, sun);
    return air;
  }

  /** The ground as this map knows it, a few metres off between its points. */
  ground(x: number, z: number): number {
    return this.at(x, z)[0];
  }

  /** How fast sun-warmed air rises at a place, m/s. Never sinks. */
  sunLift(x: number, z: number, y: number, sun: Sun): number {
    const [ground, slopeX, slopeZ] = this.at(x, z);
    return this.warm(slopeX, slopeZ, Math.max(0, y - ground), sun);
  }

  /** The stronger the sun, the faster and the higher the air rises. */
  private warm(slopeX: number, slopeZ: number, above: number, sun: Sun): number {
    const S = CFG.sunLift, slope = Math.hypot(slopeX, slopeZ);
    if (sun.power <= 0 || slope <= S.gentle) return 0;
    const facing = smooth(-0.2, 0.7, -(slopeX * sun.x + slopeZ * sun.z) / slope), top = mix(S.low, S.high, sun.power);
    return S.most * sun.power * facing * smooth(S.gentle, S.steep, slope) * (1 - smooth(0.3 * top, top, above));
  }

  /** Blended between the four nearest map points. The result is one reused array. */
  private at(x: number, z: number): Float32Array {
    const S = CFG.relief.cell, i = Math.floor(x / S), j = Math.floor(z / S), u = x / S - i, v = z / S - j, { here } = this;
    const a = this.point(i, j), b = this.point(i + 1, j), c = this.point(i, j + 1), d = this.point(i + 1, j + 1);
    for (let k = 0; k < SIZE; k++) here[k] = mix(mix(a[k], b[k], u), mix(c[k], d[k], u), v);
    return here;
  }

  private point(i: number, j: number): Float32Array {
    const key = i * 2 ** 26 + j; // unique far beyond any real flight
    let p = this.points.get(key);
    if (p) return p;
    p = this.measure(i * CFG.relief.cell, j * CFG.relief.cell);
    if (this.points.size >= CACHED) this.points.delete(this.points.keys().next().value!);
    this.points.set(key, p);
    return p;
  }

  private measure(x: number, z: number): Float32Array {
    const ground = this.land.surface(x, z), [near, wide] = CFG.relief.rings.map((r) => this.ring(x, z, r, ground));
    let tx = near.tx + wide.tx, tz = near.tz + wide.tz;
    const long = Math.max(1, Math.hypot(tx, tz));
    tx /= long;
    tz /= long;
    return Float32Array.of(ground, near.slopeX, near.slopeZ, tx, tz, Math.max(near.walls, wide.walls, 0), smooth(12, 40, near.walls) * Math.hypot(near.tx, near.tz));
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
    return { slopeX, slopeZ, walls, tx: sided ? (-c2 / sided) * strength : 0, tz: sided ? (-s2 / sided) * strength : 0 };
  }
}
