import { CFG } from '../config';
import { clamp, mix, smooth, TAU } from './math';
import { createNoise, type Noise } from './noise';
import type { Stream } from './random';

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

/** How far the winds of all heights are turned at a time, radians: each world has a compass of its own, which swings slowly. */
export function windTurn(stream: Stream): (time: number) => number {
  const base = stream.cell(0, 0) * TAU, noise = createNoise(stream.rng());
  return (time) => base + CFG.windSwing.wide * noise(time / CFG.windSwing.seconds, 0.5);
}

/** Each height layer blows its own way, and shifts slowly over land and time. */
export class Wind {
  private readonly a: Vec2 = { x: 0, z: 0 };
  private readonly b: Vec2 = { x: 0, z: 0 };

  /** Without turn the winds keep to the compass of the POC. */
  constructor(private readonly noise: Noise, private readonly turn: (time: number) => number = () => 0) {}

  /** Wind at the middle of layer i. strength is the weather's wind factor. */
  layer(i: number, x: number, z: number, time: number, strength: number, out: Vec2): Vec2 {
    const { noise } = this, { first, veer, turns: T, speeds: S } = CFG.wind;
    const dir = this.turn(time) + first + i * veer + T.wide * noise(x / T.size + i * 9.3, z / T.size + time / T.seconds);
    const speed = (S.low + i * S.more + S.wide * noise(x / S.size + i * 5.1, z / S.size + 40 + time / S.seconds)) * strength;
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
