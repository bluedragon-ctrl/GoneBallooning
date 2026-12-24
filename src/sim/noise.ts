import { mix, TAU } from './math';
import type { Rng } from './random';

export type Noise = (x: number, y: number) => number;

const GX: number[] = [];
const GY: number[] = [];
for (let i = 0; i < 16; i++) {
  GX.push(Math.cos((i / 16) * TAU) * 1.5);
  GY.push(Math.sin((i / 16) * TAU) * 1.5);
}

/** Gradient noise, about -1 to 1. */
export function createNoise(rng: Rng): Noise {
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const g = (a: number, b: number, dx: number, dy: number) => {
    const k = perm[perm[a & 255] + (b & 255)] & 15;
    return GX[k] * dx + GY[k] * dy;
  };
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
    return mix(
      mix(g(i, j, u, v), g(i + 1, j, u - 1, v), s),
      mix(g(i, j + 1, u, v - 1), g(i + 1, j + 1, u - 1, v - 1), s),
      t,
    );
  };
}
