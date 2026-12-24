import { CFG } from '../config';
import type { Land } from './land';
import { TAU } from './math';
import type { Plants } from './plants';
import type { Rng, Stream } from './random';
import type { Start } from './start';

export interface Camp {
  x: number;
  /** Height of the ground. */
  y: number;
  z: number;
  turn: number;
}

/** Room around the fire without trees or rocks. */
const CLEAR = 7;
const CACHED_CELLS = 200;

/** Lone camps whose smoke shows the wind at every height. Always in the same places for the same seed. */
export class Camps {
  /** The camp in view of the starting place. */
  readonly first: Camp | null;
  private readonly cells = new Map<string, Camp | null>();

  constructor(private readonly land: Land, private readonly plants: Plants, private readonly stream: Stream, start: Start) {
    this.first = this.find(stream.rng(), 80, (r) => {
      const a = start.yaw + (r() - 0.5) * 1.2, d = 70 + r() * 130;
      return [start.x - Math.sin(a) * d, start.z - Math.cos(a) * d];
    });
  }

  /** All camps up to this far from a place. */
  around(x: number, z: number, reach: number): Camp[] {
    const S = CFG.camps.cell, { first } = this, out: Camp[] = [];
    const add = (c: Camp | null) => { if (c && Math.hypot(c.x - x, c.z - z) <= reach) out.push(c); };
    add(first);
    for (let i = Math.floor((x - reach) / S); i <= Math.floor((x + reach) / S); i++)
      for (let j = Math.floor((z - reach) / S); j <= Math.floor((z + reach) / S); j++) add(this.inCell(i, j));
    return out;
  }

  private inCell(i: number, j: number): Camp | null {
    const key = i + ',' + j, known = this.cells.get(key), S = CFG.camps.cell;
    if (known !== undefined) return known;
    const r = this.stream.rngAt(i, j), { first } = this;
    let camp = r() < CFG.camps.share ? this.find(r, 14, () => [(i + r()) * S, (j + r()) * S]) : null;
    if (camp && first && Math.hypot(camp.x - first.x, camp.z - first.z) < S / 2) camp = null;
    if (this.cells.size >= CACHED_CELLS) this.cells.delete(this.cells.keys().next().value!);
    this.cells.set(key, camp);
    return camp;
  }

  private find(r: Rng, tries: number, pick: (r: Rng) => [number, number]): Camp | null {
    for (let t = 0; t < tries; t++) {
      const [x, z] = pick(r), turn = r() * TAU;
      if (this.suits(x, z)) return { x, y: this.land.ground(x, z), z, turn };
    }
    return null;
  }

  /** Dry, fairly level and free of trees. */
  private suits(x: number, z: number): boolean {
    const { land, plants } = this, S = CFG.world.chunk, l = land.at(x, z), y = l.h;
    if (y < 2.5 || l.mount > 0.3 || l.site.some((v) => v > 0.05)) return false;
    for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (Math.abs(land.ground(x + dx, z + dz) - y) > 1) return false;
    for (let i = Math.floor((x - CLEAR) / S); i <= Math.floor((x + CLEAR) / S); i++)
      for (let j = Math.floor((z - CLEAR) / S); j <= Math.floor((z + CLEAR) / S); j++)
        if (plants.solidsOf(i, j).some((s) => Math.hypot(s.x - x, s.z - z) < CLEAR)) return false;
    return true;
  }
}
