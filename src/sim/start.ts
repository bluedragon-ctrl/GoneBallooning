import { inSite, type Land } from './land';
import { TAU } from './math';

export interface Start {
  x: number;
  z: number;
  /** Direction to look in: along the shore, with the lake to one side. */
  yaw: number;
}

/** How far around a place it looks for open water, in metres. */
const LOOKS = [280, 400, 540];
const SIDES = 12;

/** Finds a meadow beside a large lake, as near the middle of the world as it can. */
export function findStart(land: Land): Start {
  let best = -Infinity, bx = 0, bz = 0, yaw = 0.5;
  for (let reach = 2; best < 150 && reach <= 32; reach *= 2) {
    for (let i = 0; i < 2600; i++) {
      const a = i * 2.4, r = 24 * Math.sqrt(i), x = Math.cos(a) * r * reach, z = Math.sin(a) * r * reach, l = land.bare.at(x, z);
      if (l.h < 3 || l.h > 13 || l.mount > 0.02 || inSite(l)) continue;
      const base = l.biome[0] * 200 - r * 0.02 * reach;
      if (base + 200 <= best) continue; // not even the best lake would help
      const water = lakeView(land, x, z), score = base + water.share * 200;
      if (score <= best || !land.untouched(x, z, 30)) continue;
      best = score;
      bx = x;
      bz = z;
      yaw = water.yaw;
    }
  }
  return { x: bx, z: bz, yaw };
}

/** Share is 1 where a third of the surroundings is lake, and less with more or less water. Also the direction to look in to see it. */
function lakeView(land: Land, x: number, z: number): { share: number; yaw: number } {
  let n = 0, sx = 0, sz = 0;
  for (const r of LOOKS) for (let k = 0; k < SIDES; k++) {
    const dx = Math.cos((k / SIDES) * TAU), dz = Math.sin((k / SIDES) * TAU), l = land.bare.at(x + dx * r, z + dz * r);
    if (l.h > -1 || l.lake < 0.4) continue;
    n++;
    sx += dx;
    sz += dz;
  }
  const wet = (3 * n) / (LOOKS.length * SIDES);
  return { share: wet < 1 ? wet : Math.max(0, 2 - wet), yaw: n ? Math.atan2(-sx, -sz) + 0.6 : 0.5 };
}
