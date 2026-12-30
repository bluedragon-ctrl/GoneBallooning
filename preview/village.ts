import * as THREE from 'three';
import { box, cos, DEEP, ring, round, sin, thin, type Block } from '../src/data/blocks';
import { SCALE } from '../src/data/scale';
import { part, tube, type Part } from '../src/render/geometry';
import { ball, cone } from '../src/render/plants/parts';

/*
 * Drafts for the villages: buildings, small things, fruit trees and crops. Not in the game yet. Buildings are made of
 * the same blocks as landmarks; each looks along +z and stands on y = 0, with a foot that reaches down on slopes.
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

const STONE = '#a89a8c', OLD = '#8f8479', BEAM = '#5d4435', DARKWOOD = '#6b4a35', WOOD = '#7d5f48', PLANK = '#8f7053', GLASS = '#4a5666';
export const PLASTER = ['#e9dcc2', '#dfcfae', '#d8c4a0', '#e4dccb'];
/** Old straw, grey shingles, and here and there tiles in the red of the other buildings. */
export const STRAW = ['#b99a5c', '#a98c55', '#c2a566'], SHINGLES = ['#75665a', '#6a5f58'], TILES = ['#a34d39', '#944636'];

type Side = 'front' | 'back' | 'left' | 'right';
const NEXT_TO = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] } as const;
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
const foot = (b: Building, x: number, z: number, hx: number, hz: number, top = 0.9) => b.blocks.push(box(x, z, DEEP, top, hx + 0.15, hz + 0.15, OLD, { rough: 0.01 }));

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

/** People and cattle under one long roof. */
export function longhouse({ wall, roof: cover }: Look): Building {
  const b = start(9.6, 5, [-2.4, 5.3]), top = SCALE.eaves;
  foot(b, 0, 0, 8.4, 3.9);
  b.blocks.push(box(-2.4, 0, 0.9, top, 6, 3.9, wall), box(6, 0, 0.9, top, 2.5, 3.85, PLANK));
  const ridge = roof(b, 0, 0, top, 8.4, 3.9, cover, PLANK);
  frame(b, 3.9, 'front', [-8.2, -5.2, -1.2, 3.5], 0.9, top - 0.2); frame(b, -3.9, 'back', [-8.2, -4.4, -0.6, 3.5], 0.9, top - 0.2);
  b.blocks.push(panel(6, 3.85, 0, 3.7, 1.5, 'front', BEAM, 0.14), panel(6, 3.85, 0, 3.4, 1.25, 'front', DARKWOOD, 0.2));
  chimney(b, -9, -0.8, ridge + 0.9);
  door(b, -2.9, 3.9); pane(b, -6.6, 3.9, 2, 'front'); pane(b, 1.2, 3.9, 2, 'front'); pane(b, -2.5, -3.9, 2, 'back');
  return b;
}

/** A hall with a taller wing across it, whose upper floor juts out over the yard. */
export function corner({ wall, roof: cover }: Look): Building {
  const b = start(7.4, 7, [-2.6, 2.9]), top = SCALE.eaves, up = 4.1, high = 7.4;
  foot(b, -1.2, -2.4, 5.6, 3.4); b.blocks.push(box(-1.2, -2.4, 0.9, top, 5.6, 3.4, wall));
  const ridge = roof(b, -1.2, -2.4, top, 5.6, 3.4, cover, wall);
  b.blocks.push(box(3.6, 0, DEEP, up, 3, 5, STONE, { rough: 0.01 }), box(3.6, 0.3, up, high, 3.3, 5.6, wall));
  roof(b, 3.6, 0.3, high, 3.3, 5.6, cover, wall, 'z');
  frame(b, 5.9, 'front', [0.45, 3.6, 6.75], up, high - 0.1); frame(b, 6.9, 'right', [-5.1, -1.6, 2.2, 5.7], up, high - 0.1); frame(b, 1, 'front', [-6.6, -4, 0.2], 0.9, top - 0.2, false); frame(b, -5.8, 'back', [-6.6, -3, 0.2], 0.9, top - 0.2);
  chimney(b, -6.9, -2.8, ridge + 0.9);
  door(b, -2.6, 1); pane(b, -5.3, 1, 2, 'front', 0.5); pane(b, 2.05, 5.9, 5, 'front', 0.5); pane(b, 5.15, 5.9, 5, 'front', 0.5); pane(b, 3.6, 5, 1.5, 'front', 0.45); pane(b, 6.9, 0.3, 5, 'right');
  return b;
}

/** Narrow and high, its gable to the front: stone below, and each floor wider than the one under it. */
export function townHouse({ wall, roof: cover }: Look): Building {
  const b = start(5, 5.9, [-1.3, 6]), low = 4.2, top = 8;
  b.blocks.push(box(0, 0, DEEP, low, 3.6, 4.6, STONE, { rough: 0.01 }), box(0, 0.1, low, top, 4.05, 5.15, wall));
  const ridge = roof(b, 0, 0.35, top, 4.05, 5.4, cover, wall, 'z', 1.5);
  frame(b, 5.25, 'front', [-3.9, -1.3, 1.3, 3.9], low, top - 0.1); frame(b, -5.05, 'back', [-3.9, 0, 3.9], low, top - 0.1);
  for (const s of [-1, 1]) frame(b, s * 4.05, s < 0 ? 'left' : 'right', [-4.9, 0, 5.1], low, top - 0.1);
  for (const x of [-3.3, 3.3]) b.blocks.push(box(x, 4.7, 3, low, 0.18, 0.18, BEAM, { thin: true, lean: [0, 0.5] })); // brackets
  chimney(b, 4.2, -2.2, ridge + 0.6);
  door(b, -1.3, 4.6); pane(b, 1.9, 4.6, 1.7, 'front', 0.5); pane(b, 0, 5.25, 5.4, 'front', 0.8); pane(b, 0, -5.05, 5.4, 'back', 0.5); pane(b, -4.05, 2.4, 5.4, 'left', 0.5); pane(b, 4.05, 2.4, 5.4, 'right', 0.5);
  return b;
}
export const HOUSES = { cottage, longhouse, corner, townHouse };

/* ---------- Buildings some villages have ---------- */

/** Seen above the trees, about 30 m high: old walls with buttresses, a wooden belfry and a steep cap. It carries no signs. */
export function bellTower(): Building {
  const b = start(5, 5, [0, 5.4]);
  b.blocks.push(
    box(0, 0, DEEP, 17, 3.5, 3.5, STONE, { taper: [0.9, 0.9], bands: [STONE, '#9e9184', '#b0a294'] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 3.25, z * 3.25, DEEP, 8.6, 0.95, 0.95, OLD, { taper: [0.55, 0.55], lean: [-x * 0.35, -z * 0.35] }))),
    box(0, 0, 17, 17.5, 3.95, 3.95, BEAM), box(0, 0, 17.5, 18.8, 3.75, 3.75, PLANK),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 3.45, z * 3.45, 18.8, 22.2, 0.3, 0.3, BEAM))),
    ...[-1, 1].flatMap((s) => [-1, 1].flatMap((q) => [box(q * 3.2, s * 3.45, 20.6, 22.1, 0.14, 0.12, BEAM, { thin: true, lean: [-q * 1.3, 0] }), box(s * 3.45, q * 3.2, 20.6, 22.1, 0.12, 0.14, BEAM, { thin: true, lean: [0, -q * 1.3] })])),
    box(0, 0, 21.7, 22.1, 3.5, 0.2, BEAM, thin), round(0, 0, 19.6, 20.1, 1.25, 0.95, 8, '#a8773a', thin), round(0, 0, 20.1, 21.7, 0.95, 0.35, 8, '#b5833f', thin),
    box(0, 0, 22, 24.2, 4.4, 4.4, SHINGLES[0], { taper: [0.62, 0.62] }), box(0, 0, 24.2, 31, 2.73, 2.73, SHINGLES[1], { taper: [0.03, 0.03] }), box(0, 0, 30.8, 32.4, 0.06, 0.06, BEAM, thin),
  );
  door(b, 0, 3.55);
  for (const y of [6.4, 12]) for (const s of ['front', 'back', 'left', 'right'] as const) { const [u, v] = NEXT_TO[s], r = 3.5 - (y + 9) * 0.0135; b.windows.push(panel(u * r, v * r, y, 2, 0.24, s, '#3b3f48', 0.12)); }
  return b;
}

export function barn(): Building {
  const b = start(9.4, 6.4, [0, 6.6]), top = 5.6;
  foot(b, 0, 0, 8, 5, 1.1); b.blocks.push(box(0, 0, 1.1, top, 8, 5, PLANK));
  roof(b, 0, 0, top, 8, 5, STRAW[1], PLANK, 'x', 1.4);
  frame(b, 5, 'front', [-7.8, -5, -2.6, 2.6, 5, 7.8], 1.1, top - 0.3); frame(b, -5, 'back', [-7.8, -2.6, 2.6, 7.8], 1.1, top - 0.3);
  b.blocks.push(panel(0, 5, 0, 4.7, 2.35, 'front', BEAM, 0.14), panel(0, 5, 0, 4.4, 2.05, 'front', DARKWOOD, 0.2), panel(0, 5, 0, 4.4, 0.08, 'front', BEAM, 0.24), box(0, 5.8, DEEP / 3, 0.12, 2.6, 0.8, OLD));
  return b;
}

/** Open to the front, with a hearth that glows. */
export function smithy(): Building {
  const b = start(6.8, 5.4, [2.4, 5.4]), top = SCALE.eaves;
  b.blocks.push(box(-2.7, -0.4, DEEP, top, 3.2, 3.5, STONE, { rough: 0.012 }), box(3.2, -3.6, DEEP, top - 0.2, 2.8, 0.35, STONE), box(3.2, 0, DEEP, 0.08, 2.9, 3.6, '#8d8070'));
  for (const x of [1, 5.7]) b.blocks.push(box(x, 2.7, DEEP, top - 0.3, 0.26, 0.26, BEAM), box(x + (x < 3 ? 0.2 : -0.2), 2.7, 3.7, top - 0.3, 0.13, 0.13, BEAM, { thin: true, lean: [x < 3 ? 1.1 : -1.1, 0] }));
  const ridge = roof(b, 0, -0.4, top, 5.9, 3.5, SHINGLES[1], PLANK, 'x', 1.3);
  b.blocks.push(box(3.4, -2.4, 0, 1.4, 1.5, 0.95, OLD), round(2.6, 0.9, 0, 0.9, 0.42, 0.36, 7, WOOD, thin), box(2.6, 0.9, 0.9, 1.35, 0.62, 0.22, '#3b3d44', thin), round(4.8, 1.4, 0, 1.1, 0.55, 0.5, 8, PLANK, thin));
  b.windows.push(box(3.4, -2.4, 1.4, 1.55, 1.1, 0.7, '#ff8a3c', thin));
  chimney(b, 3.4, -4.3, ridge + 1, 0.9); door(b, -2.7, 3.1); pane(b, -5.9, -0.4, 2, 'left', 0.45);
  return b;
}

/** Where all bake their bread: a small house with a round oven at its side. */
export function bakehouse({ wall }: Look): Building {
  const b = start(6.4, 4.6, [-1.6, 4.6]), top = SCALE.eaves;
  foot(b, -1.6, 0, 3.5, 3.1, 1.6); b.blocks.push(box(-1.6, 0, 1.6, top, 3.5, 3.1, wall));
  const ridge = roof(b, -1.6, 0, top, 3.5, 3.1, SHINGLES[0], wall);
  frame(b, 3.1, 'front', [-4.95, -2.8, -0.4, 1.75], 1.6, top - 0.2, false); frame(b, -3.1, 'back', [-4.95, -1.6, 1.75], 1.6, top - 0.2);
  b.blocks.push(round(4, 0, DEEP, 1.4, 2.3, 2.3, 9, OLD, { rough: 0.02 }), round(4, 0, 1.4, 2.9, 2.15, 1.65, 9, '#a98a70'), round(4, 0, 2.9, 3.7, 1.65, 0.5, 9, '#a98a70'), panel(4, 2.05, 1.5, 1, 0.6, 'front', '#3a2a24', 0.2));
  chimney(b, 2.5, -0.4, ridge + 1.2, 0.75); door(b, -1.6, 3.1); pane(b, -3.9, 3.1, 2.1, 'front', 0.42); pane(b, -5.1, 0, 2.1, 'left', 0.5);
  return b;
}

/** Marks the facets of a building that nobody can see: inside its other blocks, or below the ground. Three corners for each facet. */
export function unseen(blocks: readonly Block[], pos: ArrayLike<number>): boolean[] {
  const solid = blocks.filter((b) => !b.thin && !b.rough), E = 0.02, out: boolean[] = [];
  const inside = (b: Block, x: number, y: number, z: number) => {
    if (y < b.y - E || y > b.top + E) return false;
    const k = (y - b.y) / (b.top - b.y), u = Math.abs(x - b.x - (b.lean?.[0] ?? 0) * k), v = Math.abs(z - b.z - (b.lean?.[1] ?? 0) * k), hx = b.half[0] * (1 + ((b.taper?.[0] ?? 1) - 1) * k), hz = b.half[1] * (1 + ((b.taper?.[1] ?? 1) - 1) * k);
    return b.sides ? Math.hypot(u, v) < hx * 0.9 : !b.turn && u < hx - 0.001 && v < hz - 0.001;
  };
  for (let i = 0; i < pos.length; i += 9) {
    const c = [0, 3, 6].map((j) => [pos[i + j], pos[i + j + 1], pos[i + j + 2]] as const);
    out.push(c.every((p) => p[1] < -1.5) || solid.some((b) => c.every((p) => inside(b, ...p))));
  }
  return out;
}

/* ---------- Small things ---------- */

const small = (blocks: Block[], hx: number, hz: number): Building => ({ blocks, windows: [], smoke: [], half: [hx, hz], door: [0, hz] });
export const well = () => small([
  round(0, 0, DEEP, 1.15, 1.5, 1.45, 9, STONE), round(0, 0, 1.15, 1.35, 1.65, 1.65, 9, OLD), round(0, 0, 1.3, 1.37, 1.1, 1.1, 9, '#3f5a66', thin),
  ...[-1, 1].map((s) => box(s * 1.45, 0, 0.5, 3.7, 0.14, 0.14, WOOD, thin)), box(0, 0, 2.9, 3.1, 1.6, 0.1, DARKWOOD, thin), box(0, 0, 3.6, 5.6, 2.1, 1.5, SHINGLES[0], { taper: [1, 0.04] }),
  box(0.2, 0, 1.7, 2.9, 0.03, 0.03, '#d8c8a0', thin), round(0.2, 0, 1.4, 1.9, 0.26, 0.32, 7, PLANK, thin),
], 2.4, 2.4);
/** A market stall under a striped cloth. */
export const stall = (color = '#9c4a3a') => small([
  box(0, 0, DEEP / 4, 1.2, 2.1, 0.75, PLANK), ...[-1, 1].flatMap((x) => [box(x * 2.2, 1.1, -1, 3.1, 0.08, 0.08, WOOD, thin), box(x * 2.2, -1.1, -1, 3.8, 0.08, 0.08, WOOD, thin)]),
  ...Array.from({ length: 6 }, (_, i) => box(-2.1 + i * 0.84, 0.05, 2.95, 3.75, 0.42, 1.4, i % 2 ? '#dfd0ae' : color, { thin: true, taper: [1, 0.35], lean: [0, -0.75] })),
  ...[-1.4, -0.4, 0.6, 1.5].map((x, i) => box(x, 0.1, 1.2, 1.55, 0.36, 0.45, ['#d8642f', '#8fae3f', '#e8c04a', '#b5523c'][i], { thin: true, taper: [0.7, 0.7] })),
], 2.8, 2);
export const haystack = () => small([round(0, 0, -2, 2.3, 2, 2.2, 9, '#c2a25c'), round(0, 0, 2.3, 4.9, 2.35, 0.25, 9, '#cfae66')], 2.6, 2.6);
export const woodpile = () => small([
  box(0, 0, -2, 1.7, 2.3, 0.6, WOOD, thin), ...[0, 1].flatMap((r) => Array.from({ length: 5 }, (_, i) => box(-1.8 + i * 0.9, 0.62, 0.15 + r * 0.8, 0.75 + r * 0.8, 0.32, 0.06, (i + r) % 3 ? '#d6b184' : '#c39a6c', thin))),
  box(0, 0, 1.9, 2.4, 2.6, 1, '#7d6a5a', { thin: true, taper: [1, 0.3] }),
], 2.8, 1.2);
/** Washing on a line. In the game the wind moves it. */
export const washing = (long = 7) => small([
  ...[-1, 1].map((s) => box(s * long / 2, 0, -1, 2.9, 0.09, 0.09, WOOD, thin)), box(0, 0, 2.72, 2.76, long / 2, 0.02, '#efe6d2', thin),
  ...([[0.14, 0.7, 1.6, '#eee4cd'], [0.36, 0.5, 1.2, '#6f86a0'], [0.63, 0.75, 1.7, '#e6d9bd'], [0.87, 0.42, 1.2, '#9c4a3a']] as const).map(([k, half, tall, c]) => box((k - 0.5) * long, 0, 2.72 - tall, 2.72, half, 0.035, c, thin)),
], long / 2 + 0.4, 0.8);
/** Around the foot of the old oak on the green. */
export const bench = () => small(ring(8, (a) => box(cos(a) * 2.9, sin(a) * 2.9, -1, 0.75, 0.4, 1.12, PLANK, { turn: -a })), 3.4, 3.4);
export const sheaf = () => small([round(0, 0, -0.5, 0.75, 0.55, 0.24, 6, '#d9b04e', thin), round(0, 0, 0.75, 1.5, 0.24, 0.55, 6, '#e6c266', thin)], 0.8, 0.8);

/* ---------- Fruit trees and crops ---------- */

/** About 6.5 m high, with a low, round crown. d = 0 gives the plainer one for the middle distance. */
export function fruitTree(fruit: string, crown: readonly [string, string, string], d = 1): Part[] {
  const crowns = [[2.15, d, 0, 4.4, 0, 0, 0.9], [1.45, d, 1.25, 3.6, 0.6, 1, 0.85], [1.4, 0, -1.2, 3.7, -0.7, 2, 0.85], [1.2, 0, -0.5, 3.4, 1.35, 1, 0.8]] as const;
  /** Where a line from the middle of the crown leaves the leaves. */
  const surface = (x: number, y: number, z: number) => Math.max(...crowns.map(([r, detail, cx, cy, cz, , flat]) => {
    const R = r * (detail ? 0.97 : 0.86), px = -cx / R, py = (4 - cy) / R / flat, pz = -cz / R, dx = x / R, dy = y / R / flat, dz = z / R;
    const a = dx * dx + dy * dy + dz * dz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - 1, q = b * b - a * c;
    return q < 0 ? 0 : (Math.sqrt(q) - b) / a;
  }));
  return [
    tube([[0, -1, 0.34], [0.1, 1.3, 0.24], [-0.05, 2.7, 0.2]], '#7d6553', d ? 6 : 4), ...(d ? [tube([[0, 1.7, 0.14, 0], [1.2, 3.2, 0.08, 0.5]], '#735c4b', 4), tube([[0, 1.9, 0.14, 0], [-1, 3.3, 0.08, -0.6]], '#735c4b', 4)] : []),
    ...crowns.map(([r, detail, x, y, z, tone, flat]) => ball(r, detail, [x, y, z], crown[tone], [1, flat, 1])),
    ...Array.from({ length: d ? 18 : 0 }, (_, i) => {
      const a = i * 2.4, up = -0.35 + 1.15 * ((i * 0.37) % 1), flat = Math.sqrt(1 - up * up), t = surface(cos(a) * flat, up, sin(a) * flat);
      return part(new THREE.OctahedronGeometry(0.21, 0), fruit, { at: [cos(a) * flat * t, 4 + up * t, sin(a) * flat * t], vary: 0.16 });
    }),
  ];
}
export const APPLE = ['#d3402f', ['#7fa045', '#6d9140', '#8caa4e']] as const, PLUM = ['#7a4f9c', ['#6c8f4c', '#5f8245', '#7a9b55']] as const;

/** A tuft of ripe wheat with heavy ears. */
export const wheat = (): Part[] => Array.from({ length: 5 }, (_, i) => {
  const a = i * 2.51, r = i ? 0.42 : 0, lean = 0.12;
  return [cone(0.09, 1.0, 0.45, '#cfa948', 3, { at: [cos(a) * r, 0.45, sin(a) * r], rot: [0, a, -cos(a) * lean] }), part(new THREE.OctahedronGeometry(0.1, 0), '#e8c560', { at: [cos(a) * r * 1.2, 1.05, sin(a) * r * 1.2], scale: [1, 2.4, 1] })];
}).flat();
export const cabbage = (): Part[] => [ball(0.42, 0, [0, 0.28, 0], '#9cc07a', [1, 0.85, 1]), ...ring(4, (a) => part(new THREE.ConeGeometry(0.34, 0.5, 3), '#7fa866', { at: [cos(a) * 0.42, 0.18, sin(a) * 0.42], rot: [sin(a) * 0.9, 0, -cos(a) * 0.9], scale: [1, 1, 1] }))];
