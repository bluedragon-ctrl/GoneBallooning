import type { Patches } from '../data/biomes';

/** Which patch of a biome a place belongs to, as a number in its list of grounds. */
export function patchAt(noise: (x: number, z: number) => number, { size, levels }: Patches, x: number, z: number): number {
  const v = noise(x / size + 71, z / size + 33) + 0.4 * noise(x / (size * 0.3) + 5, z / (size * 0.3) + 17);
  let i = 0;
  while (i < levels.length && v < levels[i]) i++;
  return i;
}
