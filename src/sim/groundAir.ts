import { CFG } from '../config';
import { BIOMES, SITES, type GroundAir } from '../data/biomes';
import type { Land } from './land';
import { mix, smooth } from './math';
import { snowLineIn } from './snow';

/** What the ground at a place does to the air above it. Large biomes blend, small ones, snow and water replace what lies below them. */
export function groundAirAt(land: Land, x: number, z: number): GroundAir {
  const l = land.at(x, z), { water, snow } = CFG.ground.warms;
  let warms = 0, wind = 0;
  for (let i = 0; i < BIOMES.length; i++) {
    warms += l.biome[i] * BIOMES[i].air.warms;
    wind += l.biome[i] * BIOMES[i].air.wind;
  }
  for (let i = 0; i < SITES.length; i++) {
    const { air } = SITES[i];
    if (!air) continue;
    warms = mix(warms, air.warms, l.site[i]);
    wind = mix(wind, air.wind, l.site[i]);
  }
  if (l.h < l.water) return { warms: water, wind: 1 };
  const line = snowLineIn(l.warm);
  return { warms: mix(warms, Math.min(warms, snow), smooth(line - 10, line + 10, l.h)), wind };
}
