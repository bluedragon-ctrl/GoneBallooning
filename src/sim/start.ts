import { LAKE } from '../data/biomes';
import type { Land } from './land';

export interface Start {
  x: number;
  z: number;
  /** Direction to look in, so the lake is in view. */
  yaw: number;
}

/** Finds a meadow beside a lake, near the middle of the world. */
export function findStart(land: Land): Start {
  let best = -Infinity, bx = 0, bz = 0;
  const lakes = (x: number, z: number) => land.sitesAround(x, z).filter((s) => s.type === LAKE);
  for (let reach = 2; best === -Infinity && reach <= 32; reach *= 2) {
    for (let i = 0; i < 2600; i++) {
      const a = i * 2.4, r = 24 * Math.sqrt(i), x = Math.cos(a) * r * reach, z = Math.sin(a) * r * reach, l = land.at(x, z);
      if (l.h < 3 || l.h > 13 || l.mount > 0.02 || l.site.some((v) => v > 0.05)) continue;
      const meadow = l.biome[0];
      const shore = Math.min(400, ...lakes(x, z).map((s) => Math.abs(Math.hypot(s.x - x, s.z - z) - s.r - 70)));
      const score = meadow * 300 - shore - r * 0.02;
      if (score > best) {
        best = score;
        bx = x;
        bz = z;
      }
    }
  }
  const lake = lakes(bx, bz).sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz))[0];
  return { x: bx, z: bz, yaw: lake ? Math.atan2(bx - lake.x, bz - lake.z) + 0.35 : 0.5 };
}
