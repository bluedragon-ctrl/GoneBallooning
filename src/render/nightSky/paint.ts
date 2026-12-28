import * as THREE from 'three';
import { mix, smooth, TAU } from '../../sim/math';
import type { Rng } from '../../sim/random';

/** Helpers to paint on the night sky: stars, and clouds of facets. Directions are 1 long, places within a drawing are degrees. */
export const RAD = Math.PI / 180;

export type RGB = [number, number, number];
export const rgb = (hex: string): RGB => new THREE.Color(hex).toArray() as RGB;
export const blend = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Colour by a number from 0 to 1. */
export const ramp = (...hex: string[]) => { const c = hex.map(rgb); return (v: number): RGB => { const p = Math.min(0.9999, Math.max(0, v)) * (c.length - 1), i = Math.floor(p); return blend(c[i], c[i + 1], p - i); }; };

const spot = (x: number, y: number, n: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, y: number, n: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return mix(mix(spot(i, j, n), spot(i + 1, j, n), u), mix(spot(i, j + 1, n), spot(i + 1, j + 1, n), u), v);
}
export const cloud = (x: number, y: number, n: number) => noise(x, y, n) * 0.55 + noise(x * 2.1, y * 2.1, n + 1) * 0.3 + noise(x * 4.3, y * 4.3, n + 2) * 0.15;

/** One colour for a facet with these three corners. */
export const blend3 = ([a, b, c]: readonly { c: RGB }[]): RGB => blend(blend(a.c, b.c, 0.5), c.c, 0.33);
/** The two triangles between points a and b of row j and c and d of the next, where every second row is shifted by half a step. */
export function halves<P>(j: number, a: P, b: P, c: P, d: P, put: (...v: P[]) => void): void {
  if (j % 2) { put(a, b, d); put(a, d, c); } else { put(a, b, c); put(b, d, c); }
}

/** A flat drawing on the sky around one place. x runs to the right and y up, in degrees. */
export class Patch {
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  constructor(readonly mid: THREE.Vector3, readonly turn = 0) {
    this.right.crossVectors(this.mid, new THREE.Vector3(0, 1, 0)).normalize();
    this.up.crossVectors(this.right, this.mid);
  }
  to(x: number, y: number): THREE.Vector3 {
    const c = Math.cos(this.turn), s = Math.sin(this.turn);
    return this.mid.clone().addScaledVector(this.right, (x * c - y * s) * RAD).addScaledVector(this.up, (x * s + y * c) * RAD).normalize();
  }
}

/** All stars in one draw call. */
export class Stars {
  readonly position: number[] = [];
  readonly color: number[] = [];
  readonly look: number[] = [];
  /** A round place without stars: its middle, and the cosine of half its width. */
  empty: { mid: THREE.Vector3; edge: number } | null = null;
  /** size in pixels of a picture 900 high; need = how many times closer it must be seen to show; below 0 it is a planet, a steady point until the glass shows a globe. */
  add(dir: THREE.Vector3, size: number, [r, g, b]: RGB, need = 0, light = 1): void {
    if (this.empty && dir.dot(this.empty.mid) > this.empty.edge) return;
    this.position.push(dir.x, dir.y, dir.z);
    this.color.push(r * light, g * light, b * light);
    this.look.push(size, need, spot(dir.x * 91, dir.z * 57, dir.y * 33) * TAU);
  }
}

/** All facets of clouds, tails and figures in one draw call. They add light, or cover what is behind them, or both. */
export class Facets {
  readonly position: number[] = [];
  readonly color: number[] = [];
  readonly look: number[] = [];
  /** cover: 0 only adds light, 1 hides what is behind. flow: phase of the shimmer. */
  tri(p: THREE.Vector3[], c: RGB[], light: number[], cover = 0, flow = [-1, -1, -1]): void {
    for (let i = 0; i < 3; i++) {
      this.position.push(p[i].x, p[i].y, p[i].z);
      this.color.push(c[i][0] * light[i], c[i][1] * light[i], c[i][2] * light[i], cover * (cover ? light[i] : 0));
      this.look.push(flow[i]);
    }
  }
  /** Uneven triangles over a rectangle. paint gives colour and strength at a place; facets differ a little. */
  field(patch: Patch, wide: number, high: number, cell: number, random: Rng, paint: (x: number, y: number) => [RGB, number], uneven = 0.15, cover = 0): void {
    const nx = Math.ceil(wide / cell), ny = Math.ceil(high / cell / 0.87), pts: { p: THREE.Vector3; c: RGB; l: number }[][] = [];
    for (let j = 0; j <= ny; j++) pts.push(Array.from({ length: nx + 1 }, (_, i) => {
      const x = (i + (j % 2) / 2 - nx / 2 + (random() - 0.5) * 0.6) * cell, y = (j - ny / 2 + (random() - 0.5) * 0.6) * cell * 0.87, [c, l] = paint(x, y);
      return { p: patch.to(x, y), c, l };
    }));
    const put = (...v: { p: THREE.Vector3; c: RGB; l: number }[]) => {
      if (Math.max(...v.map((q) => q.l)) < 0.012) return;
      const f = 1 + (random() - 0.5) * 2 * uneven, c = blend3(v); // one colour per facet, soft only at its strength
      this.tri(v.map((q) => q.p), [c, c, c], v.map((q) => Math.max(0, mix(q.l, (v[0].l + v[1].l + v[2].l) / 3, 0.55) * f) * (q.l < 0.004 ? 0.25 : 1)), cover, [-2, -2, -2]);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      halves(j, pts[j][i], pts[j][i + 1], pts[j + 1][i], pts[j + 1][i + 1], put);
    }
  }
}

const STAR_COLOURS = ['#a9c4ff', '#cfdcff', '#ffffff', '#fff1cf', '#ffd79a', '#ffb089', '#ffb7dc', '#a8ffe6'].map(rgb);
export const tint = (r: Rng): RGB => STAR_COLOURS[Math.min(7, Math.floor(r() ** 1.25 * 8))];

/** Young stars, some seen only in the glass. */
export function sprinkle(stars: Stars, patch: Patch, n: number, random: Rng, where: () => [number, number], color: (r: Rng) => RGB, need: [number, number] = [2, 6.5], size: [number, number] = [2, 4]): void {
  for (let i = 0; i < n; i++) stars.add(patch.to(...where()), mix(size[0], size[1], random() ** 3), color(random), mix(need[0], need[1], random()));
}
export const around = (random: Rng, wide: number, high = wide) => (): [number, number] => { const a = random() * TAU, r = Math.sqrt(random()); return [Math.cos(a) * r * wide, Math.sin(a) * r * high]; };

