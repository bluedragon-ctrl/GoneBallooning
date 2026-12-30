import { TAU } from '../sim/math';
import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Knot, type Log } from './blocks';
import type { Light } from './landmarks';
import { SCALE } from './scale';
import { put } from './steppeland';
import { BEAM, OLD, PLANK, PLASTER, SHINGLES, STONE, STRAW, TILES, chimney, cottage, door, foot, frame, pane, panel, roof, start } from './timber';

/* Buildings in the look of the villages: bridges, mills, a hut, a lighthouse, and a village that drowned. Those at the water have it at y = 0. */

export interface Structure { blocks: Block[]; logs?: Log[] }

const PALE = '#b3a596', EDGE = '#978a7d', GREY = '#7a6654', WOOD = '#7d5f48', WEATHERED = '#84705d';
const { sqrt, min, max, SQRT1_2, PI } = Math;
/** The radius that a square trunk needs, from half its side. */
const square = (half: number) => half / SQRT1_2;

/* ---------- Round arches ---------- */

interface Arch { x: number; r: number }
/** How far up the arches the stone changes its slope, as angles. */
const STEPS = [0, 0.4, 0.75, 1.08, 1.36, PI / 2].map(sin);
/** The stone between two round arches that spring from one height: it widens until it meets the stone of the next. */
function between(left: Arch | null, right: Arch | null, edge: [number, number], from: number, hz: number, color: string, more: Partial<Block> = {}): Block[] {
  const big = max(left?.r ?? 0, right?.r ?? 0), at = (a: Arch, y: number, s: number) => a.x + s * sqrt(max(0, a.r * a.r - y * y));
  const side = (y: number): [number, number] => [left ? at(left, min(y, left.r), 1) : edge[0], right ? at(right, min(y, right.r), -1) : edge[1]];
  const levels = [...new Set([left?.r ?? 0, right?.r ?? 0].filter(Boolean).flatMap((r) => STEPS.map((k) => k * r)))].sort((a, b) => a - b).filter((y, i, all) => !i || y - all[i - 1] > big * 0.03 || y === big);
  return levels.slice(1).map((y1, i) => {
    const y0 = levels[i], [a0, b0] = side(y0), [a1, b1] = side(y1), w0 = (b0 - a0) / 2, w1 = (b1 - a1) / 2;
    return box((a0 + b0) / 2, 0, from + y0, from + y1, w0, hz, color, { taper: [w1 / w0, 1], lean: [(a1 + b1 - a0 - b0) / 2, 0], ...more });
  });
}
/** Its row of wedge stones, on both faces. */
const ringOf = (a: Arch, from: number, hz: number, half: number, n = 7): Log[] => [-1, 1].map((s) => ({
  sides: 4, color: EDGE, path: Array.from({ length: n + 1 }, (_, i): Knot => { const w = PI * (1 - i / n); return [a.x + cos(w) * (a.r + half * 0.6), from + sin(w) * (a.r + half * 0.6), s * hz, square(half)]; }),
}));

/* ---------- Stone bridge ---------- */

/** Height of the road, from one bank over the hump to the other. */
const road = (x: number) => 9.5 - 3 * (x / 40) ** 2;
/** Five round arches, the widest in the middle, and piers pointed against the current. gate = with a tower over the road, as some have. */
export function bridge(gate = false): Structure {
  const SPRING = 0.6, HZ = 3.7, arches: Arch[] = [{ x: -30, r: 5 }, { x: -16, r: 6 }, { x: 0, r: 7 }, { x: 16, r: 6 }, { x: 30, r: 5 }], blocks: Block[] = [], rails: Block[] = [], logs: Log[] = [];
  for (let i = 0; i <= arches.length; i++) {
    const l = arches[i - 1] ?? null, r = arches[i] ?? null, a = l ? l.x + l.r : -40, b = r ? r.x - r.r : 40, x = (a + b) / 2, tone = i % 2 ? STONE : PALE;
    blocks.push(box(x, 0, DEEP, SPRING, (b - a) / 2, HZ, OLD), ...between(l, r, [a, b], SPRING, HZ, tone));
    const from = l ? l.x : -40, to = r ? r.x : 40, foot = SPRING + max(l?.r ?? 0, r?.r ?? 0), n = Math.round((to - from) / 2.7);
    for (let k = 0; k < n; k++) { const u = from + ((to - from) * k) / n, v = from + ((to - from) * (k + 1)) / n, top = min(road(u), road(v)); if (top > foot) blocks.push(box((u + v) / 2, 0, foot, top, (v - u) / 2, HZ, tone)); rails.push(...[-1, 1].map((s) => box((u + v) / 2, s * 3.5, top, top + 1, (v - u) / 2, 0.36, STONE, { hidden: true }))); }
    if (l && r) for (const s of [-1, 1]) blocks.push(box(x, s * 3.7, DEEP, 3.7, 1.35, 1.35, OLD, { turn: PI / 4 }), box(x, s * 3.7, 3.7, 6, 1.45, 1.45, EDGE, { turn: PI / 4, taper: [0.1, 0.1] }));
  }
  for (const a of arches) logs.push(...ringOf(a, SPRING, HZ, 0.34));
  const line = (z: number, up: number, half: number, color: string): Log => ({ sides: 4, color, path: Array.from({ length: 11 }, (_, i): Knot => { const x = -40 + i * 8; return [x, road(x) + up, z, square(half)]; }) });
  for (const z of [-2.4, -0.8, 0.8, 2.4]) logs.push(line(z, -0.68, 0.82, z * z > 1 ? '#a8977f' : '#b3a28a')); // the road
  for (const s of [-1, 1]) logs.push(line(s * 3.55, 0.05, 0.36, EDGE), line(s * 3.5, 0.72, 0.36, STONE)); // ledge and parapet
  if (gate) {
    const x = -23.5, y = road(x) - 0.4, w = 2.9;
    for (const s of [-1, 1]) blocks.push(box(x, s * 4.15, DEEP, y + 5, w, 1.35, STONE), box(x, s * 5.9, DEEP, y + 1, w * 0.8, 0.9, OLD, { taper: [1, 0.3], lean: [0, -s * 0.6] }));
    blocks.push(box(x, 0, y + 5, y + 9, w, 5.5, STONE), box(x, 0, y + 9, y + 9.3, w + 0.35, 5.85, BEAM), box(x, 0, y + 9.3, y + 12.4, w + 0.25, 5.75, PLASTER[1]));
    const b = start(1, 1, [0, 0]);
    frame(b, x + w + 0.25, 'right', [-5.6, -1.9, 1.9, 5.6], y + 9.3, y + 12.4); frame(b, x - w - 0.25, 'left', [-5.6, -1.9, 1.9, 5.6], y + 9.3, y + 12.4);
    roof(b, x, 0, y + 12.4, w + 0.25, 5.75, SHINGLES[0], PLASTER[1], 'z', 1.3);
    pane(b, x + w + 0.25, 0, y + 10.1, 'right', 0.6, 1.5); pane(b, x - w - 0.25, 0, y + 10.1, 'left', 0.6, 1.5);
    for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) blocks.push(box(x + s * w, z, y + 5.8, y + 7.6, 0.12, 0.24, '#3b3f48', thin));
    blocks.push(...b.blocks, ...b.windows);
  }
  return { blocks: [...blocks, ...rails], logs };
}

/* ---------- Wooden bridge ---------- */

/** Height of its road, as above. */
const planks = (x: number) => 8.4 - 1.9 * (x / 40) ** 2;
/** A straight timber, and one that follows the road. */
const beam = (a: readonly number[], b: readonly number[], half: number, color: string): Log => ({ sides: 4, color, path: [a, b].map(([x, y, z], i): Knot => [x + i * 0.01, y, z, square(half)]) });
const along = (z: number, up: number, half: number, color: string): Log => ({ sides: 4, color, path: Array.from({ length: 11 }, (_, i): Knot => { const x = -40 + i * 8; return [x, planks(x) + up, z, square(half)]; }) });
/** Piles in rows of three, the outer ones leaning, with crossed braces. */
function piles(at: readonly number[], blocks: Block[], logs: Log[]): void {
  for (const x of at) {
    const top = planks(x) - 1;
    blocks.push(box(x, 0, DEEP, top, 0.42, 0.42, BEAM), ...[-1, 1].map((s) => box(x, s * 4.2, DEEP, top, 0.42, 0.42, BEAM, { lean: [0, -s * 1.7] })), box(x, 0, top - 0.1, top + 0.45, 0.5, 3.6, WOOD));
    for (const s of [-1, 1]) logs.push(beam([x + s * 0.5, 0.9, -s * 3.2], [x + s * 0.5, top - 0.3, s * 2.6], 0.17, WOOD));
    logs.push(beam([x, 1, -3.6], [x, 1, 3.6], 0.22, WOOD));
  }
}
function deck(half: number, blocks: Block[], logs: Log[]): void {
  for (let x = -40; x < 40; x += 4) { const y = min(planks(x), planks(x + 4)); blocks.push(box(x + 2, 0, y - 0.55, y - 0.02, 2, half, GREY, { hidden: true })); }
  for (let i = 0; i < 40; i++) blocks.push(box(-39 + i * 2, 0, planks(-39 + i * 2) - 0.32, planks(-39 + i * 2) + (i % 3) * 0.03, 0.94, half + (i % 2) * 0.12, ['#8f7053', '#84694f', '#987a5c'][i % 3], thin));
  for (const z of [-1, 0, 1]) logs.push(along(z * half * 0.78, -0.55, 0.26, BEAM));
}

/** A roofed bridge, dry in any weather, that passes a stone tower in the middle of the river. */
export function woodenBridge(): Structure {
  const blocks: Block[] = [], logs: Log[] = [], half = 2.7, eaves = 3.7;
  piles([-36, -28, -20, -12, -4, 4, 12, 20, 28, 36], blocks, logs); deck(half, blocks, logs);
  for (const s of [-1, 1]) {
    logs.push(along(s * half, 1.25, 0.14, BEAM), along(s * half, eaves, 0.2, BEAM));
    for (let x = -40; x <= 40; x += 4) blocks.push(box(x, s * half, planks(x) - 0.4, planks(x) + eaves, 0.18, 0.18, BEAM, thin));
    for (let x = -40; x < 40; x += 4) {
      const y = min(planks(x), planks(x + 4));
      blocks.push(box(x + 2, s * (half - 0.02), y - 0.4, y + 1.2, 2, 0.09, x % 8 ? PLANK : '#84694f'));
      for (const q of [0, 4]) logs.push(beam([x + q, planks(x + q) + 2.5, s * half], [x + (q ? 2.9 : 1.1), planks(x + 2) + eaves, s * half], 0.1, WOOD));
    }
  }
  // the roof in lengths of 8 m that follow the hump
  for (let i = 0; i < 10; i++) { const x = -36 + i * 8, y = planks(x) + eaves - 0.25; blocks.push(box(x, 0, y, y + 3.6, 4.12 + (i % 2) * 0.12, half + 1, SHINGLES[i % 2], { taper: [1, 0.05] })); }
  for (const s of [-1, 1]) blocks.push(box(s * 40.25, 0, planks(40) + eaves - 0.2, planks(40) + eaves + 2.9, 0.08, half + 0.5, PLASTER[1], { thin: true, taper: [1, 0.05] }));
  // the tower stands beside it, joined by a few planks
  const z = -8.6, r = 4.6;
  blocks.push(round(0, z, DEEP, 3, r + 0.7, r + 0.4, 8, OLD, { rough: 0.03 }), round(0, z, 3, 21, r, r * 0.93, 8, STONE, { bands: [STONE, '#9e9184', '#b0a294'] }), round(0, z, 21, 21.6, r + 0.35, r + 0.35, 8, BEAM), round(0, z, 21.6, 24.2, r + 0.1, r + 0.1, 8, PLANK), round(0, z, 24, 25.6, r + 1, r * 0.8, 8, SHINGLES[0]), round(0, z, 25.6, 33, r * 0.8, 0.12, 8, SHINGLES[1]), box(0, z, 32.8, 34.4, 0.06, 0.06, BEAM, thin));
  blocks.push(...ring(8, (a) => box(cos(a + 0.39) * (r + 0.05), z + sin(a + 0.39) * (r + 0.05), 21.6, 24.2, 0.17, 0.17, BEAM, thin)));
  for (const y of [8, 14]) for (const [u, v, side] of [[0, 1, 'front'], [0, -1, 'back'], [1, 0, 'right'], [-1, 0, 'left']] as const) if (y > 8 || v < 1) blocks.push(panel(u * r * 0.9, z + v * r * 0.9, y, 2, 0.26, side, '#3b3f48', 0.2));
  blocks.push(box(0, -3.6, planks(0) - 0.5, planks(0), 1.3, 1.1, PLANK));
  return { blocks, logs };
}

/* ---------- Water mill ---------- */

/** Its wheel turns in front of it. */
export function waterMill(): Structure {
  const b = start(1, 1, [0, 0]), wall = PLASTER[0], low = 4.1, top = 9.5;
  b.blocks.push(box(0, 0, DEEP, low, 6, 4.3, STONE, { rough: 0.015 }), box(0, 0, low, low + 0.35, 6.35, 4.6, BEAM), box(0, 0, low + 0.35, top, 6.2, 4.45, wall));
  roof(b, 0, 0, top, 6.2, 4.45, SHINGLES[0], wall, 'x', 1.3);
  for (const s of ['front', 'back'] as const) frame(b, (s === 'front' ? 1 : -1) * 4.45, s, [-6, -2, 2, 6], low + 0.3, top);
  for (const s of ['left', 'right'] as const) frame(b, (s === 'left' ? -1 : 1) * 6.2, s, [-4.2, 0, 4.2], low + 0.3, top);
  for (const x of [-4, 0, 4]) pane(b, x, 4.45, 6.2, 'front', x ? 0.5 : 0.6); for (const x of [-4, 4]) pane(b, x, -4.45, 6.2, 'back', 0.5); for (const z of [-2.1, 2.1]) pane(b, 6.2, z, 6.2, 'right', 0.5);
  door(b, 6, -1, 'right'); chimney(b, 3.4, -5, 16);
  // a hoist for the sacks under the gable
  b.blocks.push(box(7.4, 0, 12.6, 13, 0.9, 0.18, BEAM, thin), box(8, 0, 9.6, 12.6, 0.04, 0.04, '#d8c8a0', thin), round(8, 0, 8.4, 9.7, 0.5, 0.35, 7, '#cdb98f', thin));
  // lean-to
  b.blocks.push(box(-8.5, -0.8, DEEP, 0.8, 2.4, 3.3, OLD), box(-8.5, -0.8, 0.8, 3.7, 2.3, 3.1, PLANK), box(-8.4, -0.8, 3.5, 6.4, 3, 3.8, STRAW[1], { taper: [0.5, 0.9], lean: [1.4, 0] }));
  // the post that carries the axle, and the jetty
  b.blocks.push(box(-1, 8.2, DEEP, 3, 0.35, 0.35, WOOD), box(9.6, 5.6, -0.6, -0.2, 3.4, 2.6, '#9a7253'), ...[7, 12.2].map((x) => box(x, 7.8, DEEP, 0.6, 0.18, 0.18, WOOD, thin)), ...limb([[10.6, -0.2, 4.4, 0.45], [10.6, 0.9, 4.4, 0.35]], 7, '#cdb98f', thin));
  return { blocks: [...b.blocks, ...b.windows] };
}
/* ---------- Post mill ---------- */

/** A wooden house on one heavy post. All but its foot turns into the wind; the sails turn at its front. */
export function postMill(): Structure & { turns: Structure } {
  const blocks: Block[] = [
    round(0, 0, DEEP, 1.6, 7.4, 7, 10, OLD, { rough: 0.03 }), round(0, 0, 1.6, 2, 6.7, 6.5, 10, '#8f9a58'),
    round(0, 0, 1.8, 10.4, 1.15, 0.95, 8, BEAM), box(0, 0, 2, 2.9, 5.9, 0.5, WOOD), box(0, 0, 2.4, 3.3, 0.5, 5.9, WOOD),
    ...ring(4, (a) => box(cos(a) * 5.2, sin(a) * 5.2, 2.8, 8.6, 0.42, 0.42, WOOD, { lean: [-cos(a) * 4.4, -sin(a) * 4.4] })),
  ];
  const b = start(1, 1, [0, 0]), low = 9.6, top = 20.6, hx = 3.9, hz = 4.5;
  b.blocks.push(box(0, 0, low - 0.5, low, hx + 0.25, hz + 0.25, BEAM), box(0, 0, low, 15.2, hx, hz, PLANK), box(0, 0, 15.2, 15.6, hx + 0.3, hz + 0.3, BEAM), box(0, 0, 15.6, top, hx + 0.15, hz + 0.15, WEATHERED));
  roof(b, 0, 0, top, hx + 0.15, hz + 0.15, SHINGLES[0], PLANK, 'z', 1.75);
  for (const [y0, y1, more] of [[low, 15.2, 0], [15.6, top, 0.15]] as const) {
    for (const s of ['left', 'right'] as const) frame(b, (s === 'left' ? -1 : 1) * (hx + more), s, [-4.35, 0, 4.35], y0, y1);
    frame(b, hz + more, 'front', [-3.75, 3.75], y0, y1); frame(b, -hz - more, 'back', [-3.75, 3.75], y0, y1, y0 > 12);
  }
  pane(b, hx, -2.2, 11.8, 'right', 0.5); pane(b, -hx, 2.2, 11.8, 'left', 0.5); pane(b, 0, hz + 0.15, 17, 'front', 0.5); pane(b, hx + 0.15, 2.1, 17.4, 'right', 0.5); pane(b, -hx - 0.15, -2.1, 17.4, 'left', 0.5);
  b.blocks.push(panel(0, -hz, low, 3.3, 1.05, 'back', BEAM, 0.12), panel(0, -hz, low, 3, 0.8, 'back', '#6b4a35', 0.2), box(0, 5.2, 23.1, 24.1, 0.5, 0.6, BEAM, thin));
  // ladder and tail pole, by which the miller turns it: they stay within 10 m, or they would go through the cottage
  b.blocks.push(box(0, -5.5, low - 0.3, low, 1.5, 1.1, PLANK, thin), ...Array.from({ length: 9 }, (_, i) => box(0, -6.6 - i * 0.36, 8.4 - i * 1.02, 8.55 - i * 1.02, 0.95, 0.3, PLANK, thin)));
  const turnLogs: Log[] = [...[-1, 1].map((s): Log => ({ sides: 4, color: BEAM, path: [[s * 1, low - 0.2, -6.2, 0.22], [s * 1, 0, -9.7, 0.22]] })), { sides: 5, color: WOOD, path: [[2.2, low - 0.2, -4, 0.3], [2.2, 2.4, -9.9, 0.2]] }];
  const home = cottage({ wall: PLASTER[0], roof: STRAW[0] }), shift = (q: Block): Block => ({ ...q, x: q.x + 16.5, z: q.z + 2 });
  blocks.push(...[...home.blocks, ...home.windows].map(shift), ...[[-9, 7], [-10.4, 5.4]].map(([x, z]) => round(x, z, -1, 1.3, 0.75, 0.55, 7, '#cdb98f', thin)));
  // the balloon feels the house as round, or it would be hit when the wind turns; only its middle is needed, for corners reach 6.2 m
  blocks.push(round(0, 0, low - 0.5, top, 5.5, 5.5, 8, PLANK, { hidden: true }), round(0, 0, top, 27.7, 5.5, 1.6, 8, PLANK, { hidden: true }));
  return { blocks, turns: { blocks: [...b.blocks, ...b.windows], logs: turnLogs } };
}

/* ---------- Shepherd's hut: low walls of field stones, timber above, a deep roof of straw ---------- */

export const PEN = { x: 17, z: 1, r: 7 };
export function shepherd(): Block[] {
  const b = start(6, 5, [0, 4]), top = 5.4, wall = PLASTER[1], hx = 5, hz = 3.5;
  b.blocks.push(box(0, 0, DEEP, 1.9, hx + 0.2, hz + 0.2, STONE, { rough: 0.025 }), box(0, 0, 1.9, top, hx, hz, wall));
  const ridge = roof(b, 0, 0, top, hx, hz, STRAW[0], PLANK);
  frame(b, hz, 'front', [-4.85, -1.7, 1.7, 4.85], 1.9, top - 0.2); frame(b, -hz, 'back', [-4.85, 0, 4.85], 1.9, top - 0.2);
  for (const s of [-1, 1]) frame(b, s * hx, s < 0 ? 'left' : 'right', [-3.35, 0, 3.35], 1.9, top - 0.2);
  chimney(b, 3, -4.1, ridge + 0.8);
  door(b, 0, hz + 0.2); for (const x of [-3.3, 3.3]) pane(b, x, hz, 2.5, 'front', 0.5); pane(b, hx, 0, 2.5, 'right', 0.5);
  // crook, bench and trough beside the door
  b.blocks.push(box(-3.3, 4.6, 0.75, 0.95, 1.5, 0.35, PLANK, thin), ...[-1, 1].map((s) => box(-3.3 + s * 1.1, 4.6, -1, 0.75, 0.14, 0.3, WOOD, thin)), box(4.4, 5.4, -1, 0.9, 1.5, 0.55, WOOD, { ...thin, taper: [1.05, 1.15] }));
  return [
    ...b.blocks, ...b.windows,
    // the pen, with a gap for a gate
    ...Array.from({ length: 17 }, (_, i) => i).filter((i) => i !== 4).map((i) => { const a = (i / 17) * TAU; return box(PEN.x + cos(a) * 9, PEN.z + sin(a) * 9, DEEP, 1.35 + (i % 3) * 0.12, 0.5, 1.75, i % 2 ? STONE : OLD, { turn: -a, rough: 0.04 }); }),
    ...[0, 1, 2].map((i) => box(PEN.x + cos(1.48) * 9, PEN.z + sin(1.48) * 9, 0.4 + i * 0.4, 0.55 + i * 0.4, 1.4, 0.08, '#8a6248', { thin: true, turn: 0.09 })),
    round(-7.8, 1.5, DEEP, 1.8, 1.7, 1.7, 8, '#c9a660'), round(-7.8, 1.5, 1.8, 3.9, 1.8, 0.2, 8, '#d8b56c'),
  ];
}

/* ---------- Lighthouse: on a rock, beside the house of its keeper ---------- */
function keeper(): Block[] {
  const wall = PLASTER[0], cover = SHINGLES[0], b = start(5, 4, [1, 4]), top = 5.4;
  foot(b, 0, 0, 4, 3.2); b.blocks.push(box(0, 0, 0.9, top, 4, 3.2, wall));
  const ridge = roof(b, 0, 0, top, 4, 3.2, cover, wall);
  frame(b, 3.2, 'front', [-3.85, -0.6, 3.85], 0.9, top - 0.2); frame(b, -3.2, 'back', [-3.85, 0, 3.85], 0.9, top - 0.2);
  chimney(b, -1.6, -3.7, ridge + 0.6, 0.6);
  door(b, 1.5, 3.2); pane(b, -2.3, 3.2, 2, 'front'); pane(b, -4, 0, 2, 'left', 0.5);
  return [...b.blocks, ...b.windows];
}
export const lighthouse = (): Block[] => [
  round(-2.5, 0, -11, 3.2, 17, 13.5, 9, '#94837f', { rough: 0.07 }), round(12, 7, -11, 1.4, 5, 2.5, 6, '#857571', { rough: 0.12 }),
  round(0, 0, 3.2, 5, 5.9, 5.6, 10, OLD), round(0, 0, 5, 36, 5.3, 4, 10, STONE, { bands: [STONE, '#b3a596', STONE, OLD, '#b3a596', STONE] }),
  round(0, 0, 36, 38, 4.1, 5.2, 10, OLD),
  ...ring(8, (a) => box(cos(a) * 4.7, sin(a) * 4.7, 38, 39.3, 0.4, 0.95, STONE, { turn: -a })),
  round(0, 0, 38, 39.4, 0.8, 1.7, 8, '#4f4745'), ...ring(4, (a) => box(cos(a + 0.4) * 3.5, sin(a + 0.4) * 3.5, 38, 45, 0.28, 0.28, '#8a6248', thin)),
  round(0, 0, 45, 51.5, 5, 0.3, 10, TILES[1]),
  panel(0, 5.75, 3.2, SCALE.door, SCALE.doorHalf, 'front', '#6b4a35', 0.14), ...[13, 22, 30].map((y) => panel(0, 5.4 - (y - 5) * 0.042, y, 1.7, 0.6, 'front', '#56647a', 0.14)),
  ...put(keeper(), -10.2, -0.6, 0, 3.2),
];

/* ---------- Sunken village: one of our villages, drowned long ago ---------- */

/** How deep its ground lies. */
const BED = -11;
export function sunkenVillage(): Structure & { glow: Block[]; lights: Light[] } {
  const slip = 1.7, covers = [SHINGLES[0], TILES[1], '#7f7a5c', SHINGLES[1]], blocks: Block[] = [];
  const home = (x: number, z: number, turn: number, ridge: number, i: number, open = false) => {
    const b = start(1, 1, [0, 0]), hz = 4.1, e = ridge - hz * 1.5, hx = 5.6;
    b.blocks.push(box(0, 0, BED - 2, e, hx, hz, PLASTER[i % 4]));
    if (open) {
      for (const u of [-5.4, -2.7, 0, 2.7, 5.4]) for (const v of [-1, 1]) b.blocks.push(box(u, v * 4.3, e, ridge, 0.17, 0.17, BEAM, { ...thin, lean: [0, -v * 4.2] }));
      b.blocks.push(box(0, 0, ridge - 0.3, ridge + 0.1, 5.8, 0.2, BEAM), ...[-1, 1].map((v) => box(0, v * 2.3, ridge - 3.4, ridge - 3.1, 5.6, 0.14, BEAM, thin)), box(-3.6, -1.1, e, ridge - 0.6, 1.9, 3.2, SHINGLES[1], { taper: [1, 0.05], lean: [0, 1], rough: 0.03 }));
    } else roof(b, 0, 0, e, hx, hz, covers[i % 4], PLASTER[i % 4], 'x', 1.5);
    frame(b, hz, 'front', [-5.4, -1.8, 1.8, 5.4], e - 4, e); frame(b, -hz, 'back', [-5.4, 0, 5.4], e - 4, e);
    for (const u of [-3.6, 3.6]) for (const s of ['front', 'back'] as const) pane(b, u, s === 'front' ? hz : -hz, e - 2.6, s, 0.5);
    b.blocks.push(box(hx + 0.5, -0.8, BED - 2, ridge + 1.3, 0.75, 0.75, OLD, { rough: 0.03 }));
    blocks.push(...put([...b.blocks, ...b.windows], x, z, turn));
  };
  home(-6, 17, 0.25, 5.4, 0); home(12, 19, -0.35, 3.6, 1, true); home(27, 8, 1.2, 4.9, 1); home(23, -12, 0.5, 2.4, 3); home(5, -18, -0.15, 5.8, 2); home(-14, -19, 0.7, 3.2, 1); home(-30, -9, 1.45, 4.5, 0); home(-29, 13, -0.5, 1.4, 3);
  blocks.push(
    // the church: its tower leans a little
    box(-13, 0, BED - 2, 15, 3.9, 3.9, STONE, { lean: [-slip, 0.6], rough: 0.02 }), box(-14.7, 0.6, 15, 15.9, 4.4, 4.4, OLD), box(-14.7, 0.6, 15.9, 29, 4, 4, '#6b6a5f', { taper: [0.03, 0.03], lean: [-1.2, 0.4] }), box(-15.9, 1, 28.6, 31.4, 0.1, 0.1, '#c49a45', thin), box(-15.9, 1, 30, 30.25, 0.75, 0.1, '#c49a45', thin),
    ...[-1.1, 1.1].flatMap((x) => [box(-14.4 + x, 4.4, 10.4, 13.6, 0.7, 0.2, '#3f3b3c', thin), box(-14.4 + x, -3.5, 10.4, 13.6, 0.7, 0.2, '#3f3b3c', thin)]), ...[-1.1, 1.1].flatMap((z) => [box(-10.3, 0.5 + z, 10.4, 13.6, 0.2, 0.7, '#3f3b3c', thin), box(-18.4, 0.5 + z, 10.4, 13.6, 0.2, 0.7, '#3f3b3c', thin)]), box(-13.6, 4.2, 4.5, 6.7, 0.5, 0.2, '#3f3b3c', thin),
    ...[[16, 5], [-21, 24], [33, -4]].flatMap(([x, z], i) => [...limb([[x, BED - 1, z, 0.6], [x + 0.4, 1, z, 0.42], [x, 5 + i, z + 0.4, 0.2], [x + 0.6, 8 + i, z, 0.05]], 5, '#8d8278'), ...limb([[x + 0.3, 2.2, z, 0.25], [x + 2.6, 5.6, z + 1, 0.05]], 4, '#8d8278'), ...limb([[x + 0.2, 3.2, z, 0.22], [x - 2.2, 6.4, z - 1, 0.05]], 4, '#8d8278')]),
  );
  const b = start(1, 1, [0, 0]);
  b.blocks.push(box(1.2, 0, BED - 2, 0.2, 11, 5.6, '#b3a596')); roof(b, 1.2, 0, 0.2, 11, 5.6, SHINGLES[0], STONE, 'x', 1.6);
  for (const x of [-6, -2, 2, 6]) for (const z of [5.65, -5.65]) b.blocks.push(box(1.2 + x, z, -5.6, -1.4, 0.8, 0.12, '#4a5666', thin));
  blocks.push(...b.blocks);
  return {
    blocks,
    glow: [...[-6, -2, 2, 6].flatMap((x) => [5.8, -5.8].map((z) => box(1.2 + x, z, -5.4, -1.6, 0.7, 0.12, '#9ff2d8', thin))), ...[-1.1, 1.1].map((x) => box(-14.4 + x, 4.52, 10.5, 13.4, 0.5, 0.15, '#9ff2d8', thin)), ...[-1.1, 1.1].map((z) => box(-10.18, 0.5 + z, 10.5, 13.4, 0.15, 0.5, '#9ff2d8', thin))],
    lights: [{ x: 1, y: -1, z: 0, r: 17 }, { x: -14.5, y: 12, z: 0.5, r: 9 }],
  };
}
