import * as THREE from 'three';
import { CFG } from '../config';
import { BIOMES, MARSH, SITES } from '../data/biomes';
import type { Land } from '../sim/land';
import { mod } from '../sim/math';
import type { Frame } from './frame';

const MOUNTAINS = BIOMES.findIndex((b) => b.name === 'Mountains');
/** The floor of a mountain valley is the lowest ground this many points around. */
const VALLEY = 4;

/** The map has CELLS by CELLS points and wraps around. It is wider than the farthest view to both sides. */
export const CELLS = 64, CELL = 80;
export const SPAN = CELLS * CELL;
/** The mist lies level with the mean height of the ground this many points around, so it fills hollows and hills stand out. */
const AROUND = 2, SHARE = 1 / (2 * AROUND + 1) ** 2;
/** Map points looked at per frame. Land is measured only for those that came into reach. */
const FRESH = 64;

/** Materials copy textures among their uniforms. This one stays shared, so an update reaches them all. */
class SharedTexture extends THREE.DataTexture {
  override clone(): this {
    return this;
  }
}

const map = new SharedTexture(new Uint16Array(CELLS * CELLS * 4), CELLS, CELLS, THREE.RGBAFormat, THREE.HalfFloatType);
map.wrapS = map.wrapT = THREE.RepeatWrapping;
map.magFilter = map.minFilter = THREE.LinearFilter;

/** What the haze shader reads, see haze.ts. Plain objects for the same reason as there. */
export const groundMist = {
  /** At each place, the height where the mist lies, how thick it is there (1 = as over lakes), how much of the place is marsh, and how much of it has green mist. */
  map,
  /** Turns drawn positions into places on the map. */
  origin: { x: 0, y: 0 },
  /** The same numbers as in the map, at the eye. */
  eye: { x: 0, y: 1, z: 0, w: 0 },
};

/** Height of the mist and its strength at one place, before they are evened out. In most biomes it lies at water level. */
export function mistOn(land: Land, x: number, z: number): [level: number, strength: number] {
  const l = land.at(x, z);
  let level = 0, strength = 0;
  BIOMES.forEach(({ mist }, k) => {
    if (mist) level += l.biome[k] * Math.max(0, l.h);
    strength += l.biome[k] * (mist ?? 1);
  });
  SITES.forEach(({ mist }, k) => { if (mist) strength += l.site[k] * (mist - strength); });
  return [level, strength];
}

/** Keeps the map of low mist around the balloon. */
export class GroundMist {
  /** Which place each point was measured at, and what was found there. */
  private readonly atX = new Float64Array(CELLS * CELLS).fill(NaN);
  private readonly atZ = new Float64Array(CELLS * CELLS).fill(NaN);
  private readonly found = new Float32Array(CELLS * CELLS * 2);
  private readonly marsh = new Float32Array(CELLS * CELLS);
  private readonly greatMarsh = new Float32Array(CELLS * CELLS);
  /** Height of the ground, how much of the place is mountains, and the floor of the valley. */
  private readonly ground = new Float32Array(CELLS * CELLS);
  private readonly mountains = new Float32Array(CELLS * CELLS);
  private readonly floor = new Float32Array(CELLS * CELLS);
  /** How much the mist fills the valleys of the mountains, 0 to 1. Set it before update(). */
  sea = 0;
  /** Whether the mist over a great marsh is green tonight, 0 to 1. Set it before update(), too. */
  green: (x: number, z: number) => number = () => 0;
  /** The same, evened out. */
  private readonly even = new Float32Array(CELLS * CELLS * 4);
  private next = 0;

  constructor(private readonly land: Land) {}

  /** Works out the whole map at once, at the start and after a jump. */
  fill(x: number, z: number): void {
    for (let n = 0; n < CELLS * CELLS; n++) this.measure(n, x, z);
    for (let n = 0; n < CELLS * CELLS; n++) this.lowest(n);
    for (let n = 0; n < CELLS * CELLS; n++) this.smooth(n);
    map.needsUpdate = true;
  }

  update(f: Frame, eye: { x: number; z: number }): void {
    let changed = false;
    for (let i = 0; i < FRESH; i++, this.next = (this.next + 1) % (CELLS * CELLS)) {
      this.measure(this.next, f.x, f.z);
      this.lowest(this.next);
      changed = this.smooth(this.next) || changed;
    }
    if (changed) map.needsUpdate = true;
    groundMist.origin.x = mod(f.origin.x, SPAN);
    groundMist.origin.y = mod(f.origin.z, SPAN);
    this.at(eye.x, eye.z, groundMist.eye);
  }

  /** Height and strength at a place, blended between the points just as the graphics card does it. */
  at(x: number, z: number, out: { x: number; y: number; z?: number; w?: number }): void {
    const { even } = this, a = x / CELL - 0.5, b = z / CELL - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j;
    out.x = out.y = out.z = out.w = 0;
    for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) {
      const n = 4 * (mod(j + q, CELLS) * CELLS + mod(i + p, CELLS)), k = (p ? u : 1 - u) * (q ? v : 1 - v);
      out.x += even[n] * k;
      out.y += even[n + 1] * k;
      out.z += even[n + 2] * k;
      out.w += even[n + 3] * k;
    }
  }

  /** Each point stands for the place nearest to the balloon among all that share it. */
  private measure(n: number, aroundX: number, aroundZ: number): void {
    const near = (at: number, i: number) => (i + 0.5 + CELLS * Math.round((at / CELL - i - 0.5) / CELLS)) * CELL;
    const x = near(aroundX, n % CELLS), z = near(aroundZ, Math.floor(n / CELLS));
    if (x === this.atX[n] && z === this.atZ[n]) return;
    this.atX[n] = x;
    this.atZ[n] = z;
    this.found.set(mistOn(this.land, x, z), n * 2);
    const l = this.land.at(x, z);
    this.ground[n] = Math.max(0, l.h);
    this.mountains[n] = l.biome[MOUNTAINS];
    this.marsh[n] = l.site[MARSH];
    this.greatMarsh[n] = l.greatMarsh;
  }

  private lowest(n: number): void {
    const { ground, mountains, floor } = this, i = n % CELLS, j = Math.floor(n / CELLS);
    if (!mountains[n]) return;
    let low = Infinity;
    for (let b = -VALLEY; b <= VALLEY; b++) for (let a = -VALLEY; a <= VALLEY; a++) low = Math.min(low, ground[((j + b + CELLS) % CELLS) * CELLS + ((i + a + CELLS) % CELLS)]);
    floor[n] = low;
  }

  /** Returns whether the point changed. */
  private smooth(n: number): boolean {
    const { found, even, mountains, floor, marsh, greatMarsh } = this, { deep, strength: thick } = CFG.mountainAir.sea, i = n % CELLS, j = Math.floor(n / CELLS), data = map.image.data as Uint16Array;
    let level = 0, strength = 0, wet = 0, great = 0;
    for (let b = -AROUND; b <= AROUND; b++) for (let a = -AROUND; a <= AROUND; a++) {
      const m = ((j + b + CELLS) % CELLS) * CELLS + ((i + a + CELLS) % CELLS), sea = this.sea * mountains[m];
      level += found[m * 2] + (sea && sea * (floor[m] + deep));
      strength += found[m * 2 + 1] + sea * (thick - 1);
      wet += marsh[m];
      great += greatMarsh[m];
    }
    level = Math.fround(level * SHARE);
    strength = Math.fround(strength * SHARE);
    const now = [level, strength, Math.fround(wet * SHARE), great && Math.fround(great * SHARE * this.green(this.atX[n], this.atZ[n]))];
    if (now.every((v, k) => v === even[n * 4 + k])) return false;
    now.forEach((v, k) => {
      even[n * 4 + k] = v;
      data[n * 4 + k] = THREE.DataUtils.toHalfFloat(v);
    });
    return true;
  }
}
