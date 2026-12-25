import { CFG } from '../config';
import { SPECIES, type Species } from '../data/animals';
import { BIOMES, SITES } from '../data/biomes';
import type { Balloon } from './flight';
import { strongest, type Land } from './land';
import type { Landmarks } from './landmarks';
import { TAU, turn } from './math';
import type { Plants } from './plants';
import type { Rng, Stream } from './random';

export type AnimalState = 'graze' | 'look' | 'walk' | 'run';

export interface Animal {
  id: string;
  species: Species;
  x: number;
  z: number;
  dir: number;
  /** Position and heading one step earlier, for smooth drawing. */
  px: number;
  pz: number;
  pdir: number;
  turnTo: number;
  state: AnimalState;
  /** Seconds until it changes its mind. */
  left: number;
  speed: number;
  /** Phase of its steps. */
  stride: number;
}

export interface Herd {
  all: Animal[];
}

/** Herds appear near the balloon and vanish behind it. */
export class Wildlife {
  readonly herds = new Set<Herd>();
  /** Chunks already looked at; null where no herd lives. */
  private readonly cells = new Map<string, Herd | null>();

  constructor(
    private readonly land: Land,
    private readonly plants: Plants,
    private readonly landmarks: Landmarks,
    private readonly stream: Stream,
    private readonly motion: Rng,
  ) {}

  get trackedCells(): number {
    return this.cells.size;
  }

  add(x: number, z: number, ids: readonly string[], r: Rng): Herd {
    const herd: Herd = { all: [] };
    ids.forEach((id, i) => {
      const species = SPECIES[id], a = i * 2.4, d = 3 + i * 1.6, ax = x + Math.cos(a) * d, az = z + Math.sin(a) * d;
      if (this.land.ground(ax, az) < Math.min(0.6, species.lowest) || this.landmarks.covers(ax, az, undefined, 3)) return;
      const dir = r() * TAU;
      herd.all.push({
        id, species, x: ax, z: az, dir, px: ax, pz: az, pdir: dir, turnTo: dir,
        state: i % 3 === 0 ? 'look' : 'graze', left: 2 + r() * 6, speed: 0, stride: r() * 6,
      });
    });
    if (herd.all.length) this.herds.add(herd);
    return herd;
  }

  /** Adds and removes herds. Cheap, but does not need to run every step. */
  populate(b: Balloon): void {
    const S = CFG.world.chunk, { appear, vanish, herdChance } = CFG.animals;
    const far = (x: number, z: number) => Math.hypot(x - b.x, z - b.z);
    for (const h of this.herds) if (far(h.all[0].x, h.all[0].z) > vanish) this.herds.delete(h);
    for (const [key, h] of this.cells) {
      const [i, j] = key.split(',').map(Number);
      if (far((i + 0.5) * S, (j + 0.5) * S) > vanish && !(h && this.herds.has(h))) this.cells.delete(key);
    }
    const c0 = Math.floor(b.x / S), c1 = Math.floor(b.z / S), R = Math.ceil(appear / S);
    for (let i = c0 - R; i <= c0 + R; i++) for (let j = c1 - R; j <= c1 + R; j++) {
      const key = i + ',' + j;
      if (this.cells.has(key) || far((i + 0.5) * S, (j + 0.5) * S) > appear) continue;
      this.cells.set(key, null);
      const r = this.stream.rngAt(i, j);
      if (r() > herdChance) continue;
      const x = (i + 0.2 + r() * 0.6) * S, z = (j + 0.2 + r() * 0.6) * S, l = this.land.at(x, z);
      if (l.h < 0.2 || l.h > 60) continue;
      let cover = BIOMES[strongest(l.biome)].herd;
      SITES.forEach((s, k) => { if (s.cover && l.site[k] > s.nameFrom) cover = s.cover.herd; });
      const herd = this.add(x, z, cover, r);
      if (herd.all.length) this.cells.set(key, herd);
    }
  }

  step(b: Balloon, dt: number): void {
    for (const h of this.herds) for (const a of h.all) this.stepAnimal(a, b, dt);
  }

  /** Remembers where everyone is, before the next step moves them. */
  mark(): void {
    for (const h of this.herds) for (const a of h.all) {
      a.px = a.x;
      a.pz = a.z;
      a.pdir = a.dir;
    }
  }

  private stepAnimal(a: Animal, b: Balloon, dt: number): void {
    const { land, motion } = this, dx = a.x - b.x, dz = a.z - b.z;
    if (Math.hypot(dx, dz) < 16 && b.y - land.surface(a.x, a.z) < 9) {
      if (a.state !== 'run') {
        a.state = 'run';
        a.turnTo = Math.atan2(-dz, dx) + (motion() - 0.5);
      }
      a.left = 2.5;
    }
    if ((a.left -= dt) < 0) {
      a.state = a.state === 'graze' ? (motion() < 0.5 ? 'look' : 'walk') : 'graze';
      a.left = a.state === 'graze' ? 5 + motion() * 7 : 2 + motion() * 3;
      a.turnTo = a.dir + (motion() - 0.5) * 2.6;
    }
    const goal = a.state === 'run' ? a.species.run : a.state === 'walk' ? a.species.walk : 0;
    a.speed += (goal - a.speed) * Math.min(1, dt * 3);
    if (a.speed <= 0.05) return;

    const ax = a.x + Math.cos(a.dir) * 4, az = a.z - Math.sin(a.dir) * 4;
    if (this.blocked(ax, az, a.species.lowest)) a.turnTo = a.dir + 1.3;
    a.dir = turn(a.dir, a.turnTo, Math.min(1, dt * 2.6));
    const nx = a.x + Math.cos(a.dir) * a.speed * dt, nz = a.z - Math.sin(a.dir) * a.speed * dt;
    if (land.ground(nx, nz) > a.species.lowest - 0.4) {
      a.x = nx;
      a.z = nz;
    }
    a.stride += dt * (3 + a.speed * 1.7);
  }

  private blocked(x: number, z: number, lowest: number): boolean {
    if (this.land.ground(x, z) < lowest) return true;
    if (this.landmarks.covers(x, z, undefined, 1)) return true;
    const S = CFG.world.chunk;
    return this.plants.solidsOf(Math.floor(x / S), Math.floor(z / S)).some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 0.8) ** 2);
  }
}
