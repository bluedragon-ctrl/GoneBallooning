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

const STONE = '#a89a8c', OLD = '#8f8479', WOOD = '#8a6248', DARKWOOD = '#6b4a35', PLANK = '#a07a58', THATCH = '#c9a660', RIDGE = '#a98545', GLASS = '#56647a';
export const PLASTER = ['#f4ecdc', '#efdfc0', '#ead2b4', '#e6ddd0'], TILES = ['#b5523c', '#a64a38', '#c2664a'];

type Side = 'front' | 'back' | 'left' | 'right';
const NEXT_TO = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] } as const;
/** A thin panel on a wall. (x, z) is a point on the wall. */
const panel = (x: number, z: number, y: number, tall: number, half: number, side: Side, color: string, deep = 0.12) =>
  NEXT_TO[side][0] ? box(x, z, y, y + tall, deep, half, color, thin) : box(x, z, y, y + tall, half, deep, color, thin);

const start = (hx: number, hz: number, door: [number, number]): Building => ({ blocks: [], windows: [], smoke: [], half: [hx, hz], door });
const door = (b: Building, x: number, z: number, side: Side = 'front', color = DARKWOOD) => {
  b.blocks.push(panel(x, z, 0, SCALE.door + 0.25, SCALE.doorHalf + 0.2, side, '#7d583f', 0.1), panel(x, z, 0, SCALE.door, SCALE.doorHalf, side, color, 0.18));
  const [u, v] = NEXT_TO[side];
  b.blocks.push(box(x + u * 0.7, z + v * 0.7, DEEP / 3, 0.12, u ? 0.7 : 1.3, u ? 1.3 : 0.7, OLD)); // the step
};
/** A pane with wooden shutters. */
const pane = (b: Building, x: number, z: number, y: number, side: Side, shutters = '', half = 0.6, tall = 1.7) => {
  b.windows.push(panel(x, z, y, tall, half, side, GLASS, 0.14));
  if (shutters) for (const s of [-1, 1]) b.blocks.push(NEXT_TO[side][0] ? panel(x, z + s * (half + 0.36), y - 0.05, tall + 0.1, 0.32, side, shutters, 0.1) : panel(x + s * (half + 0.36), z, y - 0.05, tall + 0.1, 0.32, side, shutters, 0.1));
};
/** Walls on a stone foot. */
const walls = (b: Building, x: number, z: number, hx: number, hz: number, top: number, color: string) =>
  b.blocks.push(box(x, z, DEEP, 0.75, hx + 0.15, hz + 0.15, OLD), box(x, z, 0.75, top, hx, hz, color));
/** A tiled roof with its ridge along x or z, and plaster in the gables. */
function roof(b: Building, x: number, z: number, y: number, hx: number, hz: number, color: string, gable: string, along: 'x' | 'z' = 'x', steep = 1.08): number {
  const long = along === 'x', across = long ? hz : hx, tall = across * steep, out = 0.65;
  b.blocks.push(box(x, z, y - 0.25, y + tall, hx + (long ? 0.5 : out), hz + (long ? out : 0.5), color, { taper: long ? [1, 0.03] : [0.03, 1] }));
  for (const s of [-1, 1]) b.blocks.push(long
    ? box(x + s * (hx + 0.5), z, y - 0.25, y + tall * 0.86, 0.05, hz * 0.88, gable, { thin: true, taper: [1, 0.03] })
    : box(x, z + s * (hz + 0.5), y - 0.25, y + tall * 0.86, hx * 0.88, 0.05, gable, { thin: true, taper: [0.03, 1] }));
  return y + tall;
}
/** A thick roof of straw, cut off at its ends. Returns the height of its ridge. */
function thatch(b: Building, x: number, z: number, y: number, hx: number, hz: number): number {
  const top = y + hz * 1.2;
  b.blocks.push(box(x, z, y - 0.35, top, hx + 0.9, hz + 1.1, THATCH, { taper: [0.8, 0.05] }), box(x, z, top - 0.55, top + 0.12, hx * 0.86, 0.42, RIDGE));
  return top;
}
const chimney = (b: Building, x: number, z: number, y: number, top: number, half = 0.55) => {
  b.blocks.push(box(x, z, y, top, half, half, STONE), box(x, z, top, top + 0.25, half + 0.14, half + 0.14, OLD));
  b.smoke.push([x, top + 0.3, z]);
};
const posts = (b: Building, at: readonly number[], z: number, from: number, to: number) => b.blocks.push(...at.map((x) => box(x, z, from, to, 0.16, 0.1, WOOD, thin)));

export type Look = { wall: string; roof: string; shutters: string };

/* ---------- Houses ---------- */

/** One room under straw. */
export function cottage({ wall, shutters }: Look): Building {
  const b = start(5.6, 4.8, [0, 5]), top = SCALE.eaves;
  walls(b, 0, 0, 4.6, 3.6, top, wall);
  const ridge = thatch(b, 0, 0, top, 4.6, 3.6);
  chimney(b, 2.9, -0.7, top, ridge + 1.1);
  door(b, -0.9, 3.6);
  pane(b, 2.3, 3.6, 1.7, 'front', shutters); pane(b, -3.4, 3.6, 1.7, 'front', '', 0.5); pane(b, 1.2, -3.6, 1.7, 'back', shutters); pane(b, -4.6, 0, 1.7, 'left');
  return b;
}

/** Long and low, with a wooden stable under the same roof. */
export function farmhouse({ wall, roof: tiles, shutters }: Look): Building {
  const b = start(9.6, 5, [-2.6, 5.4]), top = SCALE.eaves;
  walls(b, -2.4, 0, 6, 4, top, wall);
  b.blocks.push(box(6, 0, DEEP, 0.75, 2.6, 4.1, OLD), box(6, 0, 0.75, top, 2.5, 3.95, PLANK), panel(6, 3.95, 0, 3.6, 1.4, 'front', DARKWOOD, 0.14), box(6, 4.05, 3.5, 3.8, 1.7, 0.16, WOOD, thin));
  const ridge = roof(b, 0.1, 0, top, 8.5, 4, tiles, wall);
  posts(b, [-8.3, -4.6, -0.6, 3.5], 4, 0.75, top);
  b.blocks.push(box(-2.4, 4, top - 0.55, top - 0.2, 6, 0.1, WOOD, thin));
  chimney(b, -5, -1, top, ridge + 1.1); door(b, -2.6, 4);
  pane(b, -6.5, 4, 1.7, 'front', shutters); pane(b, 1.4, 4, 1.7, 'front', shutters);
  for (const x of [-6, -1.6]) pane(b, x, -4, 1.7, 'back', shutters);
  pane(b, -8.4, 0, 1.7, 'left'); pane(b, -8.95, 0, top + 0.7, 'left', '', 0.5, 1.2);
  return b;
}

/** Two wings that meet, with a small yard between them. */
export function corner({ wall, roof: tiles, shutters }: Look): Building {
  const b = start(7.4, 7, [-2, 3.6]), top = SCALE.eaves;
  walls(b, 0, -2.6, 6.6, 3.6, top, wall); walls(b, 3.5, 3.2, 3.1, 3.4, top, wall);
  const ridge = roof(b, 0, -2.6, top, 6.6, 3.6, tiles, wall); roof(b, 3.5, 1.9, top, 3.1, 4.7, tiles, wall, 'z');
  chimney(b, -4.4, -3.4, top, ridge + 1.1); door(b, -1.6, 1);
  pane(b, -4.6, 1, 1.7, 'front', shutters); pane(b, 3.5, 6.6, 1.7, 'front', shutters); pane(b, 3.5, 7.15, top + 0.3, 'front', '', 0.45, 1.2);
  pane(b, 6.6, 3.4, 1.7, 'right', shutters); for (const x of [-3.4, 2.6]) pane(b, x, -6.2, 1.7, 'back', shutters); pane(b, -6.6, -2.6, 1.7, 'left');
  return b;
}

/** Stone below, a wider timbered storey above. */
export function tallHouse({ wall, roof: tiles, shutters }: Look): Building {
  const b = start(5.9, 5.3, [-1.6, 5.4]), low = 4.3, top = 8.3;
  b.blocks.push(box(0, 0, DEEP, low, 4.8, 3.9, STONE), box(0, 0, low, low + 0.35, 5.35, 4.45, WOOD), box(0, 0, low + 0.35, top, 5.2, 4.3, wall));
  const ridge = roof(b, 0, 0, top, 5.2, 4.3, tiles, wall, 'x', 1.15);
  for (const z of [4.3, -4.3]) { posts(b, [-5.05, -1.75, 1.75, 5.05], z, low + 0.3, top); b.blocks.push(box(0, z, 6, 6.25, 5.1, 0.07, WOOD, thin)); }
  chimney(b, 3.4, -1.2, top, ridge + 1.1, 0.65); door(b, -1.6, 3.9);
  pane(b, 2, 3.9, 1.6, 'front', shutters);
  for (const x of [-3.4, 0, 3.4]) { pane(b, x, 4.3, 6.05, 'front', '', 0.6, 1.6); pane(b, x, -4.3, 6.05, 'back', '', 0.6, 1.6); }
  for (const s of ['left', 'right'] as const) { const k = s === 'left' ? -1 : 1; pane(b, k * 5.2, 0, 6.05, s, '', 0.6, 1.6); pane(b, k * 5.75, 0, top + 0.8, s, '', 0.5, 1.3); }
  return b;
}
export const HOUSES = { cottage, farmhouse, corner, tallHouse };

/* ---------- Buildings some villages have ---------- */

/** Seen above the trees, about 28 m high. It carries no signs. */
export function bellTower(): Building {
  const b = start(4.6, 4.6, [0, 5]);
  b.blocks.push(
    box(0, 0, DEEP, 1.2, 3.9, 3.9, OLD, { taper: [0.95, 0.95] }), box(0, 0, 1.2, 17.5, 3.4, 3.4, '#cdbfa9', { taper: [0.94, 0.94] }), box(0, 0, 9.4, 9.9, 3.5, 3.5, STONE), box(0, 0, 17.5, 18.2, 3.7, 3.7, STONE),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 2.65, z * 2.65, 18.2, 22, 0.42, 0.42, WOOD))),
    ...[-1, 1].flatMap((s) => [box(s * 2.7, 0, 18.2, 19.3, 0.12, 2.4, PLANK, thin), box(0, s * 2.7, 18.2, 19.3, 2.4, 0.12, PLANK, thin)]),
    box(0, 0, 21.5, 21.8, 2.6, 0.2, WOOD, thin), round(0, 0, 19.9, 20.3, 1.15, 0.85, 8, '#c08a3e', thin), round(0, 0, 20.3, 21.5, 0.85, 0.35, 8, '#cf9a4a', thin),
    box(0, 0, 21.9, 27.6, 3.9, 3.9, TILES[0], { taper: [0.03, 0.03] }), box(0, 0, 27.3, 29, 0.07, 0.07, DARKWOOD, thin), box(0.6, 0, 28.2, 28.9, 0.55, 0.04, '#d9a441', { thin: true }),
  );
  door(b, 0, 3.4);
  for (const y of [6, 12.5]) { pane(b, 0, 3.38 - y * 0.011, y, 'front', '', 0.45); pane(b, 0, -3.38 + y * 0.011, y, 'back', '', 0.45); pane(b, 3.38 - y * 0.011, 0, y, 'right', '', 0.45); }
  return b;
}

export function barn(): Building {
  const b = start(9.4, 6.4, [0, 6.6]), top = 6;
  b.blocks.push(box(0, 0, DEEP, 1, 8.2, 5.2, OLD), box(0, 0, 1, top, 8, 5, PLANK));
  posts(b, [-7.9, -5, -2.4, 2.4, 5, 7.9], 5, 1, top); posts(b, [-7.9, -4, 0, 4, 7.9], -5, 1, top);
  roof(b, 0, 0, top, 8, 5, '#8f6b4a', PLANK, 'x', 1.05);
  b.blocks.push(panel(0, 5, 0, 4.8, 2.2, 'front', DARKWOOD, 0.14), panel(0, 5, 0, 4.8, 0.07, 'front', PLANK, 0.2), box(0, 5.1, 4.7, 5, 2.5, 0.16, WOOD, thin), panel(8.55, 0, top + 0.3, 2.1, 0.9, 'right', '#4a382c', 0.08), panel(8.6, 0, top + 0.3, 0.8, 0.8, 'right', '#d8b56c', 0.1));
  return b;
}

/** Open to the front, with a hearth that glows. */
export function smithy(): Building {
  const b = start(6.6, 5.6, [2.4, 5.8]), top = SCALE.eaves;
  walls(b, -2.7, -0.6, 3.2, 3.7, top, STONE);
  b.blocks.push(box(3.2, -3.9, DEEP, top - 0.2, 2.8, 0.35, STONE), box(3.2, 0, DEEP, 0.08, 2.9, 4, '#8d8070'), box(5.7, 2.9, DEEP, top - 0.3, 0.24, 0.24, WOOD), box(1, 2.9, DEEP, top - 0.3, 0.24, 0.24, WOOD));
  roof(b, 0, -0.4, top, 5.9, 3.8, '#7d6a60', PLANK, 'x', 0.85);
  b.blocks.push(box(3.4, -2.6, 0, 1.4, 1.5, 1, OLD), round(2.6, 0.9, 0, 0.9, 0.42, 0.36, 7, WOOD, thin), box(2.6, 0.9, 0.9, 1.35, 0.62, 0.22, '#3b3d44', thin), round(4.8, 1.4, 0, 1.1, 0.55, 0.5, 8, PLANK, thin));
  b.windows.push(box(3.4, -2.6, 1.4, 1.55, 1.1, 0.7, '#ff8a3c', thin));
  chimney(b, 3.4, -2.8, 1.5, 11, 0.85); door(b, -2.7, 3.1); pane(b, -5.9, -0.6, 1.7, 'left');
  return b;
}

/** Where all bake their bread: a small house with a round oven at its side. */
export function bakehouse({ wall }: Look): Building {
  const b = start(6.4, 4.4, [-1.6, 4.4]), top = SCALE.eaves;
  walls(b, -1.6, 0, 3.6, 3.1, top, wall);
  const ridge = roof(b, -1.6, 0, top, 3.6, 3.1, TILES[2], wall);
  b.blocks.push(round(3.6, 0, DEEP, 1.4, 2.5, 2.5, 9, OLD), round(3.6, 0, 1.4, 2.9, 2.35, 1.75, 9, '#c98f68'), round(3.6, 0, 2.9, 3.7, 1.75, 0.5, 9, '#c98f68'));
  b.windows.push(panel(3.6, 2.3, 1.5, 0.9, 0.55, 'front', '#4a2f26', 0.2));
  chimney(b, 1.5, 0, 2, ridge + 1.6, 0.75); door(b, -1.6, 3.1); pane(b, -4, 3.1, 1.7, 'front', '', 0.45); pane(b, -5.2, 0, 1.7, 'left');
  return b;
}

/* ---------- Small things ---------- */

const small = (blocks: Block[], hx: number, hz: number): Building => ({ blocks, windows: [], smoke: [], half: [hx, hz], door: [0, hz] });
export const well = () => small([
  round(0, 0, DEEP, 1.15, 1.5, 1.45, 9, STONE), round(0, 0, 1.15, 1.35, 1.65, 1.65, 9, OLD), round(0, 0, 1.3, 1.37, 1.1, 1.1, 9, '#3f5a66', thin),
  ...[-1, 1].map((s) => box(s * 1.45, 0, 0.5, 3.7, 0.14, 0.14, WOOD, thin)), box(0, 0, 2.9, 3.1, 1.6, 0.1, DARKWOOD, thin), box(0, 0, 3.6, 5, 2.1, 1.6, TILES[0], { taper: [1, 0.04] }),
  box(0.2, 0, 1.7, 2.9, 0.03, 0.03, '#d8c8a0', thin), round(0.2, 0, 1.4, 1.9, 0.26, 0.32, 7, PLANK, thin),
], 2.4, 2.4);
/** A market stall under a striped cloth. */
export const stall = (color = '#c9503f') => small([
  box(0, 0, DEEP / 4, 1.2, 2.1, 0.75, PLANK), ...[-1, 1].flatMap((x) => [box(x * 2.2, 1.1, -1, 3.1, 0.08, 0.08, WOOD, thin), box(x * 2.2, -1.1, -1, 3.8, 0.08, 0.08, WOOD, thin)]),
  ...Array.from({ length: 6 }, (_, i) => box(-2.1 + i * 0.84, 0.05, 2.95, 3.75, 0.42, 1.4, i % 2 ? '#f6ecd6' : color, { thin: true, taper: [1, 0.35], lean: [0, -0.75] })),
  ...[-1.4, -0.4, 0.6, 1.5].map((x, i) => box(x, 0.1, 1.2, 1.55, 0.36, 0.45, ['#d8642f', '#8fae3f', '#e8c04a', '#b5523c'][i], { thin: true, taper: [0.7, 0.7] })),
], 2.8, 2);
export const haystack = () => small([round(0, 0, -2, 2.3, 2, 2.2, 9, THATCH), round(0, 0, 2.3, 4.9, 2.35, 0.25, 9, '#d8b56c')], 2.6, 2.6);
export const woodpile = () => small([
  box(0, 0, -2, 1.7, 2.3, 0.6, WOOD, thin), ...[0, 1].flatMap((r) => Array.from({ length: 5 }, (_, i) => box(-1.8 + i * 0.9, 0.62, 0.15 + r * 0.8, 0.75 + r * 0.8, 0.32, 0.06, (i + r) % 3 ? '#d6b184' : '#c39a6c', thin))),
  box(0, 0, 1.9, 2.4, 2.6, 1, '#7d6a5a', { thin: true, taper: [1, 0.3] }),
], 2.8, 1.2);
/** Washing on a line. In the game the wind moves it. */
export const washing = (long = 7) => small([
  ...[-1, 1].map((s) => box(s * long / 2, 0, -1, 2.9, 0.09, 0.09, WOOD, thin)), box(0, 0, 2.72, 2.76, long / 2, 0.02, '#efe6d2', thin),
  ...([[0.12, 0.62, 1.5, '#fbf7ec'], [0.31, 0.42, 1, '#7f9fc4'], [0.47, 0.42, 1.2, '#e6b6a0'], [0.68, 0.72, 1.6, '#fbf7ec'], [0.88, 0.36, 0.9, '#c9503f']] as const).map(([k, half, tall, c]) => box((k - 0.5) * long, 0, 2.72 - tall, 2.72, half, 0.035, c, thin)),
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
