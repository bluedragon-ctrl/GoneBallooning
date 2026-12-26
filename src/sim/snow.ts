import type { Land } from './land';
import { mix, smooth, TAU } from './math';

/** The same without its ragged edge. */
export const snowLineIn = (warm: number) => mix(36, 132, smooth(0.12, 0.5, warm));

/** Height above which the ground is white, in metres. warm = of the same place. */
export const snowLineAt = (land: Land, x: number, z: number, warm: number) => snowLineIn(warm) + 10 * land.noise(x / 60, z / 60);

/** Places looked at around the balloon, so that single white peaks and small valleys do not switch the weather. */
const AROUND = [[0, 0], ...[70, 150].flatMap((r) => [0, 1, 2, 3, 4].map((i) => [r * Math.cos((i / 5) * TAU + r), r * Math.sin((i / 5) * TAU + r)]))];

/** Share of what falls here that is snow: 1 in cold land and above the snow line, 0 over green land, between them a mix. */
export function snowShare(land: Land, x: number, z: number): number {
  let white = 0;
  for (const [dx, dz] of AROUND) {
    const { h, warm } = land.at(x + dx, z + dz), line = snowLineAt(land, x + dx, z + dz, warm);
    white += Math.max(1 - smooth(0.18, 0.28, warm), smooth(line - 10, line + 10, h));
  }
  return smooth(0.15, 0.8, white / AROUND.length);
}
