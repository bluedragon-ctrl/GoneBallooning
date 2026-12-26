import type { Patches } from '../data/biomes';

/** How far zones by height reach up and down from their levels, metres. */
const RAGGED = 11;

/** Which patch of a biome a place belongs to, as a number in its list of grounds. above = metres above the snow line, for zones by height. */
export function patchAt(noise: (x: number, z: number) => number, { size, levels, byHeight }: Patches, x: number, z: number, above = 0): number {
  const n = noise(x / size + 71, z / size + 33) + 0.4 * noise(x / (size * 0.3) + 5, z / (size * 0.3) + 17), v = byHeight ? above + RAGGED * n : n;
  let i = 0;
  while (i < levels.length && v < levels[i]) i++;
  return i;
}
