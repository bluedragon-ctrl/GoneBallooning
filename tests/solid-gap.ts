import { gapTo, standing, toLocal, type Landmark, type Standing } from '../src/sim/landmarks';

/** Metres from a point to the nearest solid block of a landmark or house at that height; negative inside one. */
export function solidGap(built: Landmark | Standing, x: number, y: number, z: number): number {
  const l = 'blocks' in built ? built : standing(built), [lx, lz] = toLocal(l, x, z), gap = { distance: 0, nx: 0, nz: 0 };
  return Math.min(Infinity, ...l.blocks.filter((b) => !b.thin && y > l.y + b.y && y < l.y + b.top).map((b) => gapTo(b, lx, lz, y - l.y, l.stretch, gap).distance));
}
