import { landmarkKind } from '../src/data/landmarks';
import { gapTo, toLocal, type Landmark } from '../src/sim/landmarks';

/** Metres from a point to the nearest solid block of a landmark at that height; negative inside one. */
export const solidGap = (l: Landmark, x: number, y: number, z: number) => {
  const [lx, lz] = toLocal(l, x, z), gap = { distance: 0, nx: 0, nz: 0 };
  return Math.min(Infinity, ...landmarkKind(l.kind).blocks.filter((b) => !b.thin && y > l.y + b.y && y < l.y + b.top).map((b) => gapTo(b, lx, lz, y - l.y, l.stretch, gap).distance));
};
