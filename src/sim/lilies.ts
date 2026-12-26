import { MARSH } from '../data/biomes';
import { GIANT_LILIES } from '../data/smallLife';
import type { Land } from './land';
import type { Landmarks } from './landmarks';
import { cellsWithin } from './math';
import type { Stream } from './random';
import { Recent } from './recent';

export interface GiantLily { x: number; z: number; turn: number; size: number }

/** The rare giant water lilies in the pools of the Marshes, at most one per map cell. Only something to see: they move nothing. */
export class GiantLilies {
  private readonly cells = new Recent<string, GiantLily | null>(256);

  constructor(private readonly land: Land, private readonly stream: Stream, private readonly landmarks: Landmarks) {}

  within(x: number, z: number, reach: number): GiantLily[] {
    return cellsWithin(x, z, reach, GIANT_LILIES.cell).flatMap(([i, j]) => this.of(i, j) ?? []).filter((l) => Math.hypot(l.x - x, l.z - z) < reach);
  }

  private of(i: number, j: number): GiantLily | null {
    const key = i + ',' + j, known = this.cells.get(key);
    return known === undefined ? this.cells.set(key, this.find(i, j)) : known;
  }

  /** Still, open water with room for all its leaves. */
  private find(i: number, j: number): GiantLily | null {
    const { cell, share, tries, size, room, deep } = GIANT_LILIES, r = this.stream.rngAt(i, j);
    if (r() > share) return null;
    for (let t = 0; t < tries; t++) {
      const x = (i + r()) * cell, z = (j + r()) * cell;
      if (this.land.at(x, z).site[MARSH] < 0.7 || this.land.ground(x, z) > -deep) continue;
      if ([0, 1, 2, 3, 4, 5].some((k) => this.land.ground(x + room * Math.cos(k * 1.047), z + room * Math.sin(k * 1.047)) > -deep / 2) || this.landmarks.covers(x, z, undefined, room)) continue;
      return { x, z, turn: r() * Math.PI * 2, size: size[0] + (size[1] - size[0]) * r() };
    }
    return null;
  }
}
