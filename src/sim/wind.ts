import { CFG } from '../config';
import { clamp, mix, smooth } from './math';
import type { Noise } from './noise';

export interface Vec2 {
  x: number;
  z: number;
}

/** Which layer blows at this height. Between two layers it is a fraction. */
export function layerAt(y: number): number {
  const { heights } = CFG.wind, last = heights.length - 1;
  if (y >= heights[last]) return last;
  let i = 0;
  while (y >= heights[i + 1]) i++;
  return Math.max(0, i + (y - heights[i]) / (heights[i + 1] - heights[i]));
}

/** The height of a layer, or of a fraction between two. */
export function layerHeight(l: number): number {
  const { heights } = CFG.wind, i = clamp(Math.floor(l), 0, heights.length - 2);
  return mix(heights[i], heights[i + 1], l - i);
}

/** Each height layer blows its own way, and shifts slowly over land and time. */
export class Wind {
  private readonly a: Vec2 = { x: 0, z: 0 };
  private readonly b: Vec2 = { x: 0, z: 0 };

  constructor(private readonly noise: Noise) {}

  /** Wind at the middle of layer i. strength is the weather's wind factor. */
  layer(i: number, x: number, z: number, time: number, strength: number, out: Vec2): Vec2 {
    const { noise } = this;
    const dir = -1.1 + i * CFG.wind.veer + 1.1 * noise(x / 1700 + i * 9.3, z / 1700 + time / 500);
    const speed = (4 + i * 2.1 + 3 * noise(x / 900 + i * 5.1, z / 900 + 40 + time / 300)) * strength;
    out.x = Math.cos(dir) * speed;
    out.z = Math.sin(dir) * speed;
    return out;
  }

  at(x: number, z: number, y: number, time: number, strength: number, out: Vec2): Vec2 {
    const l = layerAt(y), i = Math.min(Math.floor(l), CFG.wind.heights.length - 2), k = smooth(0.15, 0.85, l - i);
    const a = this.layer(i, x, z, time, strength, this.a), b = this.layer(i + 1, x, z, time, strength, this.b);
    out.x = mix(a.x, b.x, k);
    out.z = mix(a.z, b.z, k);
    return out;
  }
}
