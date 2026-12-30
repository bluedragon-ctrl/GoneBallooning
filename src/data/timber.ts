import { box, DEEP, type Block } from './blocks';
import { SCALE } from './scale';

/*
 * Parts of medieval houses, for villages and single landmarks: walls of plaster between dark beams on a foot of field
 * stones, steep roofs of straw or shingles, small windows (look approved by the user). Buildings look along +z and
 * stand on y = 0, with a foot that reaches down on slopes.
 */

export interface Building {
  blocks: Block[];
  /** Panes: dark by day, lit in the evening. */
  windows: Block[];
  /** Tops of chimneys. */
  smoke: [x: number, y: number, z: number][];
  /** Half the room it takes, metres. */
  half: [number, number];
  /** Where its path begins, in front of the door. */
  door: [x: number, z: number];
}

export const STONE = '#a89a8c', OLD = '#8f8479', BEAM = '#5d4435', DARKWOOD = '#6b4a35', WOOD = '#7d5f48', PLANK = '#8f7053', GLASS = '#4a5666';
/** Of a forge while no fire burns in it. */
export const EMBERS = '#5c4438';
export const PLASTER = ['#e9dcc2', '#dfcfae', '#d8c4a0', '#e4dccb'];
/** Old straw, grey shingles, and here and there tiles in the red of the other buildings. */
export const STRAW = ['#b99a5c', '#a98c55', '#c2a566'], SHINGLES = ['#75665a', '#6a5f58'], TILES = ['#a34d39', '#944636'];

export type Side = 'front' | 'back' | 'left' | 'right';
export const NEXT_TO = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] } as const;
/** A thin panel on a wall. (x, z) is a point on the wall. */
export const panel = (x: number, z: number, y: number, tall: number, half: number, side: Side, color: string, deep = 0.12, more: Partial<Block> = {}) =>
  NEXT_TO[side][0] ? box(x, z, y, y + tall, deep, half, color, { thin: true, ...more }) : box(x, z, y, y + tall, half, deep, color, { thin: true, ...more });

export const start = (hx: number, hz: number, door: [number, number]): Building => ({ blocks: [], windows: [], smoke: [], half: [hx, hz], door });
export const door = (b: Building, x: number, z: number, side: Side = 'front', tall = SCALE.door, half = SCALE.doorHalf) => {
  const [u, v] = NEXT_TO[side];
  b.blocks.push(panel(x, z, 0, tall + 0.3, half + 0.25, side, BEAM, 0.12), panel(x, z, 0, tall, half, side, DARKWOOD, 0.2), box(x + u * 0.7, z + v * 0.7, DEEP / 3, 0.12, u ? 0.7 : half + 0.5, u ? half + 0.5 : 0.7, OLD));
};
/** A small window in a heavy frame, with a post in its middle. */
export const pane = (b: Building, x: number, z: number, y: number, side: Side, half = 0.6, tall = 1.5) => {
  b.blocks.push(panel(x, z, y - 0.2, tall + 0.4, half + 0.2, side, BEAM, 0.1));
  if (half > 0.5) b.blocks.push(panel(x, z, y, tall, 0.08, side, BEAM, 0.2));
  b.windows.push(panel(x, z, y, tall, half, side, GLASS, 0.15));
};
/** A pane that shines at night: the dark one again, a little thicker, so that it lies in front of it. */
export const lit = (w: Block, color: string): Block => ({ ...w, color, half: w.half[0] < w.half[1] ? [w.half[0] * 1.2, w.half[1] * 0.96] : [w.half[0] * 0.96, w.half[1] * 1.2] });
/** Beams on a wall between two heights: posts at each place, a beam above and below, and slanting braces in the outer bays. */
export function frame(b: Building, wall: number, side: Side, at: readonly number[], from: number, to: number, braces = true): void {
  const long = NEXT_TO[side][0] === 0, put = (c: number, y: number, top: number, half: number, lean = 0) => b.blocks.push(long
    ? box(c, wall, y, top, half, 0.12, BEAM, { thin: true, lean: [lean, 0] }) : box(wall, c, y, top, 0.12, half, BEAM, { thin: true, lean: [0, lean] }));
  const first = at[0], last = at[at.length - 1], mid = (first + last) / 2, half = (last - first) / 2 + 0.18;
  for (const c of at) put(c, from, to, 0.18);
  put(mid, to - 0.36, to, half); put(mid, from, from + 0.3, half);
  if (braces) for (const s of [-1, 1]) { const c = s < 0 ? first : last; put(c - s * 0.15, from + (to - from) * 0.35, to - 0.3, 0.14, -s * Math.min(1.5, (to - from) * 0.42)); }
}
/** A steep roof with its ridge along x or z, and beams in its gables. Returns the height of its ridge. */
export function roof(b: Building, x: number, z: number, y: number, hx: number, hz: number, color: string, gable: string, along: 'x' | 'z' = 'x', steep = 1.45): number {
  const long = along === 'x', across = long ? hz : hx, tall = across * steep, out = 0.6, straw = STRAW.includes(color), top = y + tall;
  b.blocks.push(box(x, z, y - (straw ? 0.6 : 0.35), top, hx + (long ? 0.55 : out), hz + (long ? out : 0.55), color, { taper: long ? [1, 0.05] : [0.05, 1] }));
  if (straw) b.blocks.push(box(x, z, top - 0.6, top + 0.15, long ? hx + 0.62 : 0.4, long ? 0.4 : hz + 0.62, '#8f7444'));
  for (const s of [-1, 1]) {
    const wall = (long ? x + s * (hx + 0.55) : z + s * (hz + 0.55)), c = long ? z : x, w = across * 0.86, h = tall * 0.84, foot = y - (straw ? 0.6 : 0.35);
    const put = (at: number, from: number, to: number, half: number, color: string, deep: number, lean = 0, taper = 1) => b.blocks.push(long
      ? box(wall, at, from, to, deep, half, color, { thin: true, lean: [0, lean], taper: [1, taper] }) : box(at, wall, from, to, half, deep, color, { thin: true, lean: [lean, 0], taper: [taper, 1] }));
    put(c, foot, y + h, w, gable, 0.05, 0, 0.03);
    put(c, foot, foot + 0.34, w, BEAM, 0.1); put(c, foot, y + h * 0.9, 0.15, BEAM, 0.1);
    for (const q of [-1, 1]) put(c + q * w * 0.62, foot, y + h * 0.5, 0.13, BEAM, 0.09, -q * w * 0.52);
  }
  return top;
}
/** A heavy chimney of field stones, from the ground up along a wall. */
export const chimney = (b: Building, x: number, z: number, top: number, half = 0.7) => {
  b.blocks.push(box(x, z, DEEP, 4.6, half * 1.45, half * 1.45, STONE, { rough: 0.03, taper: [0.9, 0.9] }), box(x, z, 4.6, top, half, half, STONE), box(x, z, top, top + 0.3, half + 0.12, half + 0.12, OLD));
  b.smoke.push([x, top + 0.35, z]);
};
export const foot = (b: Building, x: number, z: number, hx: number, hz: number, top = 0.9) => b.blocks.push(box(x, z, DEEP, top, hx + 0.15, hz + 0.15, OLD, { rough: 0.01 }));

export type Look = { wall: string; roof: string };

/* ---------- Houses ---------- */

/** One room under a steep roof, usually of straw. */
export function cottage({ wall, roof: cover }: Look): Building {
  const b = start(5.8, 4.8, [-0.9, 5]), top = SCALE.eaves;
  foot(b, 0, 0, 4.4, 3.5); b.blocks.push(box(0, 0, 0.9, top, 4.4, 3.5, wall));
  const ridge = roof(b, 0, 0, top, 4.4, 3.5, cover, wall);
  frame(b, 3.5, 'front', [-4.25, -2.2, 0.4, 4.25], 0.9, top - 0.2); frame(b, -3.5, 'back', [-4.25, 0, 4.25], 0.9, top - 0.2);
  chimney(b, 5, -0.6, ridge + 0.9);
  door(b, -0.9, 3.5); pane(b, 2.3, 3.5, 2, 'front'); pane(b, -4.4, 0, 2, 'left', 0.5); pane(b, 2, -3.5, 2, 'back');
  return b;
}
