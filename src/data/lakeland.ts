import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown, type Extra, type Knot, type Log } from './blocks';
import type { Fire, Light, Ribbon, Smoke } from './landmarks';
import { TAU } from '../sim/math';

/* Landmarks of lakes and rivers. Their foot is the water, y = 0. */

interface Model { blocks: Block[]; logs?: Log[]; crowns?: Crown[]; glow?: Block[]; lights?: Light[]; smoke?: Smoke[]; fires?: Fire[]; ribbons?: Ribbon[] }

const STONE = '#a89a8c', OLD = '#8f8479', PLASTER = '#efe3cc', WOOD = '#8a6248', BEAM = '#5f4637', GREY = '#8d7f72', THATCH = '#c9a660', ROOF = '#b5523c', MOSS = '#7f8f52', LIT = '#ffc766', PANE = '#56647a';
const gable = (x: number, z: number, y: number, top: number, hx: number, hz: number, color: string, more: Extra = {}) => box(x, z, y, top, hx, hz, color, { taper: [1, 0.03], ...more });
/** A thin panel that faces along z, or along x. */
const front = (x: number, z: number, y: number, tall: number, half: number, color: string) => box(x, z, y, y + tall, half, 0.14, color, thin);
const side = (x: number, z: number, y: number, tall: number, half: number, color: string) => box(x, z, y, y + tall, 0.14, half, color, thin);
const line = (a: readonly number[], b: readonly number[], r: number, color: string, sag = 0, n = sag ? 8 : 1): Log =>
  // a path straight along z has no side to begin from, so it bends by a centimetre
  ({ path: Array.from({ length: n + 1 }, (_, i): Knot => { const k = i / n; return [a[0] + (b[0] + 0.01 - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k, r]; }), sides: 4, color });
const rowboat = (x: number, z: number, turn: number, color: string) => [box(x, z, -0.4, 0.75, 2.3, 0.75, color, { turn, taper: [1.25, 1.35] }), box(x, z, 0.75, 0.8, 2.6, 0.82, '#5a4338', { turn, thin: true })];

/* ---------- Fishing hut: on stilts, with a great square net on a pole ---------- */
export function fishingHut(): Model {
  const y = 3, e = y + 5.4, net = { x: 11.5, y: 4.2, z: 1, r: 4.6 }, tip = [11.5, 12.6, 1];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [net.x + a * net.r, net.y + 0.6, net.z + b * net.r]);
  const mesh = (k: number, way: boolean): Log => { const at = (s: number): Knot => { const u = way ? k : s, v = way ? s : k; return [net.x + u * net.r, net.y + 0.6 - 1.9 * (1 - u * u) * (1 - v * v), net.z + v * net.r, 0.05]; }; return { path: [-1, -0.5, 0, 0.5, 1].map(at), sides: 3, color: '#d9d2b8' }; };
  return {
    blocks: [
      ...[-5, 0, 5].flatMap((x) => [-3.8, 0, 3.8].map((z) => round(x, z, DEEP, y, 0.3, 0.26, 6, BEAM, { lean: [x * 0.02, 0] }))), box(0.4, 0, y - 0.4, y, 6.6, 5, GREY),
      box(-1.2, -0.6, y, e, 4.1, 3.2, '#8b7462'), ...[-5.3, 2.9].flatMap((x) => [-3.8, 2.6].map((z) => box(x, z, y, e, 0.24, 0.24, BEAM))), ...[1.6, 3.4].map((h) => front(-1.2, 2.62, y + h, 0.12, 4.1, '#74604f')),
      gable(-1.2, -0.6, e - 0.4, e + 4.4, 5.1, 4.6, THATCH), box(-1.2, -0.6, e + 4, e + 4.7, 4.9, 0.4, '#a98545'), round(-3.6, -2, e, e + 5.6, 0.55, 0.5, 6, OLD, { rough: 0.04 }),
      front(0.6, 2.7, y, 3, 0.8, '#6b4a35'), front(-3.2, 2.7, y + 1.7, 1.6, 0.7, PANE), side(3, -0.8, y + 1.7, 1.6, 0.7, PANE),
      // the pole of the net and its winch
      ...limb([[5.4, 3, 1, 0.24], [5.6, 7.4, 1, 0.22]], 6, BEAM), round(5.4, 1, y + 0.7, y + 1.5, 0.55, 0.55, 8, WOOD),
      // a jetty back to the shore, and nets that dry on it
      ...Array.from({ length: 4 }, (_, i) => [-1, 1].map((s) => round(s * 1.1, -7.5 - i * 5, DEEP, 3.4 - i * 0.2, 0.18, 0.16, 5, BEAM))).flat(), box(0, -14, 2.3, 2.6, 1.2, 9.2, GREY), box(5.4, 4.7, y, y + 1.2, 0.1, 0.1, BEAM, thin),
      ...[-6, 6.6].map((x) => box(x, 4.8, y, y + 1.2, 0.1, 0.1, BEAM, thin)), box(-3.6, 4.8, y + 1.1, y + 1.25, 2.4, 0.08, BEAM, thin), ...rowboat(-2, 8.6, 0.25, '#4f7a86'),
      ...[-1, 1].map((s) => box(2.8 + s * 0.4, 5, -0.5, y, 0.06, 0.06, BEAM, thin)),
      ...[0, 1, 2, 3, 4].map((i) => box(-5.4 + i * 0.75, 4.8, y + 0.35, y + 1.1, 0.06, 0.18, '#c8cfcf', thin)),
    ],
    logs: [line([3.4, 5, 1], tip, 0.16, WOOD), line([5.6, 7.4, 1], [5.9, 3.9, 1], 0.2, BEAM), ...corners.map((c) => line(tip, c, 0.06, '#7a6a55')), ...corners.map((c, i) => line(c, corners[(i + 1) % 4], 0.1, WOOD)), ...[-0.66, -0.33, 0, 0.33, 0.66].flatMap((k) => [mesh(k, true), mesh(k, false)]), line(tip, [5.4, 4.2, 1], 0.05, '#7a6a55')],
    glow: [front(-3.2, 2.78, y + 1.85, 1.3, 0.55, LIT), side(3.08, -0.8, y + 1.85, 1.3, 0.55, LIT)], lights: [{ x: -3, y: y + 2.5, z: 3, r: 8 }], smoke: [{ x: -3.6, y: e + 5.7, z: -2, color: '#d6d2cc' }],
  };
}

/* ---------- Ferry raft: on a rope across a river ---------- */
const FERRY = 26;
export function ferry(): Model {
  const mast = (s: number) => [...[-1, 1].map((z) => round(s * (FERRY + 3), z * 1.9, -3, 9.6, 0.34, 0.26, 6, BEAM, { lean: [0, -z * 1.5] })), box(s * (FERRY + 3), 0, 6, 6.4, 0.2, 1.3, BEAM), round(s * (FERRY + 3), 0, 7.8, 8.8, 0.8, 0.8, 8, WOOD), ...[0, 1, 2, 3].map((i) => box(s * (FERRY - 3 + i * 1.9), 0, -4, 0.7 + i * 0.75, 1.2, 2.4, i % 2 ? GREY : '#978a7d'))];
  const rx = 5, hx = -32, hz = -14, h = 4.6, b = 3.4;
  return {
    blocks: [
      ...mast(-1), ...mast(1),
      ...[-2.4, -1.2, 0, 1.2, 2.4].map((z, i) => box(rx, z, -0.35, 0.5, 5.4 - (i % 2) * 0.3, 0.56, i % 2 ? '#7d5a47' : WOOD)), ...[-3.4, 0, 3.4].map((x) => box(rx + x, 0, 0.5, 0.72, 0.25, 3, BEAM)),
      ...[-1, 1].flatMap((z) => [box(rx, z * 2.8, 1.7, 1.86, 4.6, 0.09, BEAM, thin), ...[-4.5, 0, 4.5].map((x) => box(rx + x, z * 2.8, 0.5, 1.8, 0.1, 0.1, BEAM, thin))]), ...[-4.4, 4.4].map((x) => box(rx + x, 0, 0.5, 5, 0.16, 0.16, BEAM)),
      box(rx + 1.8, -1.2, 0.72, 1.9, 0.7, 0.7, '#a87a55'), round(rx + 0.2, -1.5, 0.72, 2, 0.5, 0.42, 7, '#75523f'),
      // the house of the ferryman, his bell and his lamp
      box(hx, hz, DEEP, h + 1, 5.2, 4, STONE, { rough: 0.03 }), box(hx, hz, h + 1, h + 5.6, 5, 3.8, PLASTER), ...[-4.9, -1.6, 1.6, 4.9].map((x) => front(hx + x, hz + 3.8, h + 1, 4.6, 0.2, BEAM)), front(hx, hz + 3.8, h + 3.7, 0.3, 5, BEAM),
      gable(hx, hz, h + 5.3, h + 10.4, 6, 5.1, THATCH), box(hx, hz, h + 10, h + 10.7, 5.6, 0.45, '#a98545'), box(hx + 2.8, hz - 1.4, h + 5, h + 12, 0.7, 0.7, OLD, { rough: 0.04 }), front(hx, hz + 4.05, h, 3, 0.8, '#6b4a35'), ...[-3.3, 3.3].map((x) => front(hx + x, hz + 3.9, h + 1.7, 1.7, 0.65, PANE)), side(hx + 5.05, hz, h + 1.7, 1.7, 0.7, PANE),
      ...[-1, 1].map((s) => box(-28.5 + s * 1.1, 6, -2, b + 4, 0.15, 0.15, BEAM)), gable(-28.5, 6, b + 4, b + 5.2, 1.9, 0.9, ROOF), round(-28.5, 6, b + 2.5, b + 3.7, 0.62, 0.28, 8, '#c49a45'),
      ...rowboat(-20, 7.5, 1.2, '#75523f'),
    ],
    logs: [line([-FERRY - 3, 8.3, 0], [rx - 4.4, 4.8, 0], 0.09, '#d8c9a0', 1.2), line([rx - 4.4, 4.8, 0], [rx + 4.4, 4.8, 0], 0.09, '#d8c9a0'), line([rx + 4.4, 4.8, 0], [FERRY + 3, 8.3, 0], 0.09, '#d8c9a0', 0.9)],
    glow: [...[-3.3, 3.3].map((x) => front(hx + x, hz + 4.02, h + 1.85, 1.4, 0.5, LIT))], lights: [{ x: hx, y: h + 2.5, z: hz + 5, r: 9 }], smoke: [{ x: hx + 2.8, y: h + 12.1, z: hz - 1.4, color: '#d6d2cc' }],
  };
}

/* ---------- Island ruin: a small castle on a rock in the lake ---------- */
export function islandRuin(): Model {
  const y = 6, S = '#bdb1a2', O = '#a79b8e', wall = [0, 6, 4.4, 2.6, 5.5, 8.5, 9.5, 7.5, 9, 10, 7, 3.2, 1.6];
  const birch = (x: number, z: number, k: number) => ({ trunk: limb([[x, y - 0.5, z, 0.24 * k], [x + 0.2, y + 5 * k, z, 0.16 * k], [x, y + 8 * k, z, 0.05]], 5, '#e9e4d8'), crown: [{ x: x + 0.2, y: y + 5.6 * k, z, wide: 1.45 * k, tall: 2.6 * k, color: '#8fb03e' }, { x: x - 0.1, y: y + 7.4 * k, z: z + 0.2, wide: 1 * k, tall: 1.8 * k, color: '#a3bf4c' }] });
  const trees = [birch(3, 2, 1), birch(-13, 6, 0.8), birch(10, -4, 0.9)];
  return {
    crowns: trees.flatMap((t) => t.crown),
    blocks: [
      ...trees.flatMap((t) => t.trunk),
      round(0, 0, DEEP * 1.6, y - 2.4, 25, 20.5, 11, '#8d827c', { rough: 0.09 }), round(-1, -1, y - 2.8, y, 20, 17.5, 11, '#988d85', { rough: 0.05 }), round(-1, -1, y - 0.2, y + 0.4, 17.4, 16, 11, MOSS, { rough: 0.05 }),
      ...[[23, 9, 6, 3], [-19, 17, 7, 4.5], [-25, -5, 5, 2.4], [12, -22, 6, 5], [30, -4, 3.4, 1.5]].map(([x, z, r, h]) => round(x, z, DEEP * 1.6, h, r, r * 0.3, 7, '#857a75', { rough: 0.13 })),
      // the keep, open at the top and torn on one side
      round(-6, -5, y - 1, y + 2, 7.6, 7, 10, O, { rough: 0.03 }), round(-6, -5, y + 2, y + 17, 6.8, 6.4, 10, S, { rough: 0.025 }),
      ...ring(10, (a, i) => box(-6 + cos(a) * 5.6, -5 + sin(a) * 5.6, y + 16.8, y + [22, 26.5, 27.5, 27, 23, 19.5, 18, 17.6, 17.8, 19][i], 0.95, 2.05, i % 2 ? S : O, { turn: -a, rough: 0.04 })),
      ...[[-0.5, 5], [1.2, 10], [2.2, 13], [1.9, 4.5]].map(([a, h]) => { const x = -6 + cos(a) * 6.55, z = -5 + sin(a) * 6.55; return box(x, z, y + h, y + h + 2.2, 0.3, 0.5, '#4b4644', { turn: -a, thin: true }); }), box(-6 + cos(1.57) * 6.75, -5 + 6.75, y + 0.4, y + 3.4, 0.8, 0.3, '#4b4038', thin),
      // the wall around the yard, with a gate toward the landing place
      ...wall.flatMap((h, i) => { const a = 0.785 + (i / 13) * TAU, x = -1 + cos(a) * 15.2, z = -1 + sin(a) * 15.2; return h ? [box(x, z, y - 3, y + h, 1.1, 3.9, i % 2 ? O : S, { turn: -a, rough: 0.05 }), ...(h > 8 ? [-1, 1].map((s) => box(x - sin(a) * s * 2.3, z + cos(a) * s * 2.3, y + h - 0.2, y + h + 1.3, 1.1, 0.9, O, { turn: -a })) : [])] : []; }),
      ...[-1, 1].map((s) => box(9.5 + s * 2.9, 9.8 - s * 2.9, y - 2, y + 8.4, 1.5, 1.5, S, { turn: 0.785, rough: 0.04 })), box(9.5, 9.8, y + 6.4, y + 8.8, 5.6, 1.4, O, { turn: 0.785, rough: 0.04 }),
      // what is left of the chapel: one gable with its window
      ...[-1, 1].map((s) => box(5.5 + s * 3.3, -8.5, y - 1, y + 8, 1.3, 0.9, S, { rough: 0.04 })), box(5.5, -8.5, y - 1, y + 2.4, 2.2, 0.8, O), box(5.5, -8.5, y + 7.8, y + 13.4, 4.6, 0.9, S, { taper: [0.06, 1] }), box(5.5, -8.5, y + 2.4, y + 7.8, 0.2, 0.3, O, thin), box(5.5, -8.5, y + 5, y + 5.4, 2, 0.3, O, thin),
      // steps down to the water
      ...Array.from({ length: 7 }, (_, i) => box(12 + i * 1.35, 12.3 + i * 1.35, DEEP, y - i * 0.95, 0.95, 2.4, i % 2 ? O : S, { turn: -0.785 })), ...rowboat(25.5, 20.5, -0.5, '#75523f'),
      // ivy on the keep and moss on the wall
      ...[[0.6, 11, 1.5], [0.95, 14.5, 1.7], [1.35, 9, 1.4], [2.7, 12, 1.6]].map(([a, h, w]) => box(-6 + cos(a) * 6.75, -5 + sin(a) * 6.75, y, y + h, 0.4, w, '#5f7a3c', { turn: -a, taper: [0.6, 0.25], lean: [-cos(a) * 0.35, -sin(a) * 0.35], rough: 0.09 })),
      ...[2, 5, 9].map((i) => { const a = 0.785 + (i / 13) * TAU; return box(-1 + cos(a) * 15.2, -1 + sin(a) * 15.2, y + wall[i] - 0.4, y + wall[i] + 0.5, 1.4, 2.6, MOSS, { turn: -a, rough: 0.08 }); }),
    ],
  };
}

/* ---------- Sunken village: roofs and a church tower out of the water ---------- */
const BED = -11;
export function sunkenVillage(): Model {
  const tiles = ['#9c5a48', '#8a6a58', '#a86450', '#7d6a5c'], slip = 1.7;
  const home = (x: number, z: number, turn: number, ridge: number, i: number, open = false): Block[] => {
    const e = ridge - 5, c = cos(turn), s = sin(turn), at = (u: number, v: number) => [x + u * c + v * s, z - u * s + v * c] as const, [cx, cz] = at(3.6, -1.3);
    return [box(x, z, BED - 2, e, 5.8, 4.2, '#d8ccb4', { turn }), ...[-3.6, 0, 3.6].flatMap((u) => [1, -1].map((v) => { const [a, b] = at(u, v * 4.22); return box(a, b, e - 2.8, e - 0.9, 0.65, 0.12, PANE, { turn, thin: true }); })),
      ...(open ? [-4.8, -2.4, 0, 2.4, 4.8].flatMap((u) => [-1, 1].map((v) => { const [a, b] = at(u, v * 4.4); return box(a, b, e, ridge, 0.16, 0.16, BEAM, { lean: [-v * 4.3 * s, -v * 4.3 * c], thin: true }); })).concat(box(x, z, ridge - 0.3, ridge + 0.1, 5.6, 0.18, BEAM, { turn })) : [gable(x, z, e, ridge, 6.4, 4.9, tiles[i % 4], { turn }), box(x, z, ridge - 0.35, ridge + 0.15, 6.4, 0.3, '#7a5042', { turn })]), box(cx, cz, e, ridge + 1.6, 0.65, 0.65, OLD, { turn, rough: 0.04 })];
  };
  return {
    blocks: [
      // the church: its tower leans a little
      box(-13, 0, BED - 2, 15, 3.9, 3.9, STONE, { lean: [-slip, 0.6], rough: 0.02 }), box(-14.7, 0.6, 15, 15.9, 4.4, 4.4, OLD), box(-14.7, 0.6, 15.9, 29, 4, 4, '#6f7f78', { taper: [0.03, 0.03], lean: [-1.2, 0.4] }), box(-15.9, 1, 28.6, 31.4, 0.1, 0.1, '#c49a45', thin), box(-15.9, 1, 30, 30.25, 0.75, 0.1, '#c49a45', thin),
      ...[-1.1, 1.1].flatMap((x) => [box(-14.4 + x, 4.4, 10.4, 13.6, 0.7, 0.2, '#3f3b3c', thin), box(-14.4 + x, -3.5, 10.4, 13.6, 0.7, 0.2, '#3f3b3c', thin)]), ...[-1.1, 1.1].flatMap((z) => [box(-10.3, 0.5 + z, 10.4, 13.6, 0.2, 0.7, '#3f3b3c', thin), box(-18.4, 0.5 + z, 10.4, 13.6, 0.2, 0.7, '#3f3b3c', thin)]), box(-13.6, 4.2, 4.5, 6.7, 0.5, 0.2, '#3f3b3c', thin),
      box(1.2, 0, BED - 2, 0.2, 11, 5.6, '#cdbfa8'), gable(1.2, 0, 0.2, 7.4, 11.5, 6.3, '#8a6a58'), box(1.2, 0, 7, 7.6, 11.5, 0.35, '#6f5548'), ...[-6, -2, 2, 6].flatMap((x) => [5.65, -5.65].map((z) => box(1.2 + x, z, -5.6, -1.4, 0.8, 0.12, PANE, thin))),
      ...home(-6, 17, 0.25, 4.2, 0), ...home(12, 19, -0.35, 2.6, 1, true), ...home(27, 8, 1.2, 3.8, 2), ...home(23, -12, 0.5, 1.4, 3), ...home(5, -18, -0.15, 4.6, 0), ...home(-14, -19, 0.7, 2.2, 1), ...home(-30, -9, 1.45, 3.4, 2), ...home(-29, 13, -0.5, 0.6, 3),
      ...[[16, 5], [-21, 24], [33, -4]].flatMap(([x, z], i) => [...limb([[x, BED - 1, z, 0.6], [x + 0.4, 1, z, 0.42], [x, 5 + i, z + 0.4, 0.2], [x + 0.6, 8 + i, z, 0.05]], 5, '#8d8278'), ...limb([[x + 0.3, 2.2, z, 0.25], [x + 2.6, 5.6, z + 1, 0.05]], 4, '#8d8278'), ...limb([[x + 0.2, 3.2, z, 0.22], [x - 2.2, 6.4, z - 1, 0.05]], 4, '#8d8278')]),
    ],
    glow: [...[-6, -2, 2, 6].flatMap((x) => [5.8, -5.8].map((z) => box(1.2 + x, z, -5.4, -1.6, 0.7, 0.12, '#9ff2d8', thin))), ...[-1.1, 1.1].map((x) => box(-14.4 + x, 4.52, 10.5, 13.4, 0.5, 0.15, '#9ff2d8', thin)), ...[-1.1, 1.1].map((z) => box(-10.18, 0.5 + z, 10.5, 13.4, 0.15, 0.5, '#9ff2d8', thin))],
    lights: [{ x: 1, y: -1, z: 0, r: 17 }, { x: -14.5, y: 12, z: 0.5, r: 9 }],
  };
}

/* ---------- Shipwreck: an old wooden ship on a sandbar ---------- */
export function shipwreck(): Model {
  const heel = 0.42, H = '#6f5a4a', H2 = '#7f6856', RIB = '#8d7762';
  /** A place in the ship: along, up from the keel and to the side, then laid over on its side. */
  const lay = (x: number, y: number, z: number): [number, number, number] => [x, y * cos(heel) - z * sin(heel) - 0.6 + x * 0.05, y * sin(heel) + z * cos(heel)];
  const hull = (u: number, v: number) => { const w = 5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.4 : 5)), 0.6) + 0.25, k = Math.abs(v); return lay(u * 17, 7.6 * Math.pow(k, 1.7) + 3 * u * u * (0.35 + 0.65 * k), Math.sign(v) * w * Math.pow(k, 0.55)); };
  const strip = (from: number, to: number, v: number, r: number, color: string, n = 9): Log => ({ path: Array.from({ length: n + 1 }, (_, i): Knot => [...hull(from + ((to - from) * i) / n, v), r]), sides: 4, color });
  const rib = (u: number, top: number, low: number): Log => ({ path: Array.from({ length: 13 }, (_, i): Knot => { const v = -low + ((low + top) * i) / 12; return [...hull(u, v), 0.3]; }), sides: 5, color: RIB });
  const ends = [0.3, 0.2, 0.38, 0.12, 0.24, 0.02, 0.16, -0.08, 0.04, -0.2], foot = lay(-1, 1, 0), top = lay(-2.5, 17, 0), up = (x: number, y: number, z = 0) => lay(x, y, z), st = lay(-14, 9, 0);
  const mast = limb([[foot[0], foot[1], foot[2], 0.5], [top[0], top[1], top[2], 0.3]], 6, '#7d6a58');
  /** What is left of the sail: strips that hang straight down from the yard. */
  const sail = [[-4.6, 5.2], [-3.1, 7.8], [-1.6, 4], [-0.1, 6.5], [1.4, 2.6], [2.9, 4.8], [4.4, 3]].map(([z, l], i) => { const [x, y, d] = lay(-2.2, 14.98 + z * 0.08, z); return box(x, d, y - l, y, 0.05, 0.3, i % 2 ? '#e4d9bd' : '#d8ccae', { thin: true, taper: [1, 2.2] }); });
  return {
    blocks: [
      ...mast, ...sail, ...limb([up(17, 3.4), up(18.6, 8.5), up(20.4, 12.4)].map(([x, y, z]): Knot => [x, y, z, 0.3]), 5, '#5a4839'),
      ...[-12, -8, -4].map((x) => { const [a, b, c] = lay(x, 3, 0); return box(a, c, DEEP, b + 1.4, 2.3, 2.6, '#4a3d35'); }),
      box(st[0], st[2], st[1] - 1.4, st[1] - 0.9, 3.2, 3.6, H2, thin),
    ],
    logs: [
      { path: Array.from({ length: 11 }, (_, i): Knot => [...hull(-1 + i * 0.2, 0.0001), 0.5]), sides: 5, color: '#5a4839' },
      ...ends.flatMap((e, i) => { const v = 0.12 + (i / 9) * 0.88; return [strip(-0.99, e, v, 0.46, i % 3 ? H : H2), strip(-0.99, e - 0.12 - (i % 3) * 0.1, -v, 0.46, i % 2 ? H : H2)]; }),
      strip(0.62, 0.99, 0.35, 0.44, H, 4), strip(0.55, 0.99, 0.5, 0.44, H2, 4), strip(0.7, 0.99, 0.72, 0.44, H, 4), strip(0.66, 0.99, -0.4, 0.44, H, 4),
      ...[-0.95, -0.75, -0.55, -0.35].map((u) => rib(u, 1.04, 1.04)), ...[-0.15, 0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84].map((u, i) => rib(u, [1.05, 1, 0.92, 1.04, 0.8, 1, 0.9, 1][i], [1, 0.7, 0.9, 0.6, 0.95, 0.7, 0.9, 0.8][i])),
      { path: [[...hull(0.98, 0.0001), 0.5], [...up(18.6, 8.5), 0.42], [...up(20.4, 12.4), 0.3]], sides: 5, color: '#5a4839' }, line(up(19.4, 10.5), up(25, 14), 0.24, RIB),
      // the raised deck at the stern
      ...[-1, 1].flatMap((z) => [0, 1, 2].map((i) => line(up(-17.6, 11 + i * 0.95, z * 3.9), up(-10.4, 10 + i * 0.95, z * 4.6), 0.5, i % 2 ? H2 : '#8c6f54'))), ...[0, 1, 2].map((i) => line(up(-17.6, 11 + i * 0.95, -3.9), up(-17.6, 11 + i * 0.95, 3.9), 0.5, i % 2 ? H2 : '#8c6f54')), ...[-3.9, -1.3, 1.3, 3.9].map((z) => line(up(-17.4, 6, z * 0.8), up(-17.8, 14, z), 0.3, RIB)),
      ...[-3, -1.5, 0, 1.5, 3].map((z) => line(up(-17, 7.4, z), up(-6 + (z % 2) * 1.5, 7, z * 1.35), 0.72, z % 2 ? '#94806a' : '#8a7560')),
      // mast, yard, ropes and a torn sail
      { path: [[...foot, 0.55], [...top, 0.36]], sides: 7, color: '#7d6a58' }, line(up(-2.4, 14.5, -5.8), up(-2.2, 15.4, 5.2), 0.22, '#7d6a58'), line(top, up(-13, 11.8, 3.5), 0.05, '#c9b88f', 1), line(top, up(18, 9), 0.05, '#c9b88f', 1.4), line(top, up(-3, 8, -4.8), 0.05, '#c9b88f'),
      line([16, 0.4, 11], [25, 0.7, 14], 0.4, RIB), line([-6, 0.2, 14.5], [2, 0.5, 12.5], 0.3, H2),
    ],
    ribbons: [{ x: top[0], y: top[1] - 0.2, z: top[2], long: 4.5, color: '#b5523c' }],
  };
}
/* ---------- River guardians: two huge stone figures ---------- */
/** How far each stands from the middle of the river. */
export const GATE = 44;
function figure(x: number, lady: boolean): Block[] {
  const A = '#a39a90', B = '#958b81', C = '#877d74', at = (b: Block): Block => ({ ...b, x: b.x + x }), flat = (dx: number, dz: number, y: number, top: number, w: number, d: number, k: number, color: string, more: Extra = {}): Block => ({ x: dx, z: dz, y, top, half: [w, d], taper: [k, k], sides: 10, color, ...more });
  return [
    box(0, 0, DEEP * 1.7, 5, 11, 10, C, { rough: 0.03, taper: [0.94, 0.94] }), box(0, 0, 5, 7.6, 9.4, 8.6, B, { rough: 0.02 }), ...[-6, -2, 2, 6].map((q) => front(q, 9.6, 1.4, 2.6, 1, '#6f665f')),
    // robe with folds, cloak behind
    flat(0, 0, 7.6, 20, 7.6, 6.2, 0.88, A, { rough: 0.025 }), flat(0, 0, 20, 31, 6.7, 5.5, 0.86, A, { rough: 0.025 }), ...[-5, -3, -1, 1, 3, 5].map((q, i) => box(q * 1.12, 5.9 - q * q * 0.1, 7.6, 29.5, 0.62, 0.8, i % 2 ? B : '#aca398', { taper: [0.5, 0.6], lean: [-q * 0.32, -1.5] })),
    box(0, -4.6, 7.6, 43, 7.8, 1.9, C, { taper: [0.86, 0.8], lean: [0, 1.6], rough: 0.03 }), flat(0, 0, 30.6, 32.4, 6.2, 5.1, 1, C),
    flat(0, 0, 32.4, 42, 5.6, 4.6, lady ? 1.14 : 1.3, A, { rough: 0.02 }), flat(0, -0.2, 42, 45.4, lady ? 6.5 : 7.4, lady ? 5 : 5.7, 0.42, B, { rough: 0.02 }), round(0, 0, 44.4, 47.6, 2, 1.8, 8, A),
    // head
    flat(0, 0.4, 46.6, 49.4, 2.3, 2.5, 1.22, A), flat(0, 0.4, 49.4, 53.6, 2.8, 3.05, 0.86, A), box(0, 3.4, 49, 51, 0.42, 0.55, A, { taper: [0.6, 0.35] }), box(0, 3.1, 51, 51.7, 2.1, 0.45, B), ...[-1, 1].map((s) => box(s * 1.05, 3.24, 50.25, 50.9, 0.55, 0.15, '#6a615b', thin)), box(0, 3.1, 47.9, 48.3, 0.8, 0.2, '#6f665f', thin),
    ...(lady ? [
      flat(0, -0.9, 46, 54.6, 3.5, 2.9, 0.82, C, { rough: 0.03 }), flat(0, -0.7, 54.6, 56, 2.9, 2.5, 0.5, C), ...[-1, 1].map((s) => box(s * 3.2, 1.6, 38, 52, 0.9, 1.1, C, { taper: [0.9, 1], lean: [-s * 0.5, -0.8] })), flat(0, 0, 52.6, 53.7, 3.35, 3.4, 1, '#b0a498'),
      // her arms hold a bowl
      ...[-1, 1].flatMap((s) => [...limb([[s * 7, 31.5, 2.6, 1.7], [s * 7.1, 37, 0.6, 2.1], [s * 5.9, 43.6, 0, 2]], 7, A), ...limb([[s * 7, 31.4, 2.4, 1.75], [s * 2.8, 34.6, 8, 1.05]], 7, B), box(s * 6.6, 3.4, 22, 32.4, 1.1, 1.9, C, { taper: [1.1, 0.9], rough: 0.04 })]),
      round(0, 8.6, 33.6, 34.6, 1.2, 1.6, 9, C), round(0, 8.6, 34.6, 37.2, 2.1, 4.3, 10, B, { rough: 0.02 }), round(0, 8.6, 37.2, 37.8, 4.5, 4.5, 10, C),
    ] : [
      flat(0, -0.1, 52, 55, 3.2, 3.4, 0.86, C), flat(0, -0.1, 55, 57.4, 2.75, 2.9, 0.3, C), flat(0, -0.1, 51.8, 52.8, 3.45, 3.65, 1, B), box(0, -1, 54, 60, 0.45, 2.6, B, { taper: [1, 0.5] }), ...[-1, 1].map((s) => box(s * 2.95, 0.9, 47.6, 52, 0.4, 1.6, C)),
      box(0, 2.9, 40.8, 48.4, 1.1, 0.8, C, { taper: [2, 1.1] }),
      ...[-1, 1].flatMap((s) => [...limb([[s * 8.2, 34, 1.8, 1.9], [s * 8.6, 39, 0.6, 2.4], [s * 7, 44.2, 0, 2.7]], 7, A), round(s * 7.7, 0, 42.4, 46.4, 3.4, 1.8, 7, C, { rough: 0.03 }), ...limb([[s * 1.1, 31.6, 7.8, 1.3], [s * 8.2, 34.4, 1.8, 1.9]], 7, B)]),
      // both hands on his sword
      box(0, 8.4, 7.4, 26, 0.7, 0.45, '#b3aba0', { taper: [2, 1.3] }), box(0, 8.4, 26, 27.5, 4.4, 0.8, C), round(0, 8.4, 27.5, 32.4, 0.6, 0.6, 7, B), round(0, 8.4, 32.4, 34, 1.1, 0.9, 7, C),
    ]),
    // moss on what faces the sky
    ...[-1, 1].map((s) => round(s * (lady ? 4.4 : 7.2), -0.4, lady ? 43.8 : 45.6, lady ? 45 : 47, 1.9, 0.9, 6, MOSS, { rough: 0.1 })), box(4, -5, 7.4, 8.3, 4.6, 3, MOSS, { rough: 0.06 }), box(-8.6, 2, 4.8, 5.6, 1.6, 6, MOSS, { rough: 0.06 }),
  ].map(at);
}
export const guardians = (): Model => ({ blocks: [...figure(-GATE, false), ...figure(GATE, true)], fires: [{ x: GATE, y: 36.9, z: 8.8, kind: 'bonfire' }] });

/* ---------- Lake palace: white towers on an island, lit at night ---------- */
export function palace(): Model {
  const W = ['#f3eee4', '#e6dfd2', '#fbf7ee'], T = '#3f7f86', T2 = '#4f959a', GOLD = '#d8ac4c', glow: Block[] = [], blocks: Block[] = [];
  const win = (x: number, z: number, y: number, a: number, r: number, tall = 2.2) => { const at = (q: number) => [x + cos(a) * q, z + sin(a) * q] as const; blocks.push(box(...at(r), y, y + tall, 0.16, 0.6, PANE, { turn: -a, thin: true })); glow.push(box(...at(r + 0.1), y + 0.1, y + tall - 0.1, 0.14, 0.5, LIT, { turn: -a, thin: true })); };
  const tower = (x: number, z: number, from: number, to: number, r: number, roof: number, onion = false) => {
    blocks.push(round(x, z, from, to, r, r * 0.9, 10, W[blocks.length % 2]), round(x, z, to - 0.2, to + 1.2, r * 0.95, r * 1.28, 10, W[2]), round(x, z, to + 1.2, to + 2.4, r * 1.28, r * 1.28, 10, W[1]));
    if (onion) blocks.push(round(x, z, to + 2.4, to + 2.4 + r * 0.7, r * 0.95, r * 1.2, 10, T), round(x, z, to + 2.4 + r * 0.7, to + 2.4 + r * 1.5, r * 1.2, r * 0.75, 10, T2), round(x, z, to + 2.4 + r * 1.5, to + 2.4 + r * 2.5, r * 0.75, 0.12, 10, T));
    else blocks.push(round(x, z, to + 2.4, to + 2.4 + roof * 0.35, r * 1.2, r * 0.66, 10, T), round(x, z, to + 2.4 + roof * 0.35, to + 2.4 + roof, r * 0.66, 0.1, 10, T2));
    const tip = to + 2.4 + (onion ? r * 2.5 : roof); blocks.push(round(x, z, tip - 0.4, tip + 2, 0.22, 0.03, 5, GOLD, thin));
    for (let y = from < 0 ? 5 : from + 4, i = 0; y < to - 3; y += 4.5, i++) for (const k of [0, 1, 2]) win(x, z, y, 0.5 + i * 0.5 + k * 2.09, r * (0.97 - 0.1 * ((y - from) / (to - from))));
  };
  const tier = (r: number, y: number, top: number, n: number) => { blocks.push(round(0, 0, y, top, r, r * 0.97, 14, W[0]), round(0, 0, top, top + 0.5, r * 1.02, r * 1.02, 14, W[1]), ...ring(14, (a) => { const q = r * 0.985; return box(cos(a) * q, sin(a) * q, top + 0.5, top + 1.5, 0.3, r * 0.21, W[2], { turn: -a }); })); for (let i = 0; i < n; i++) win(0, 0, y + (top - y) * 0.3, ((i + 0.5) / 14) * TAU * (14 / n), r * 0.97, 3); };
  blocks.push(round(0, 0, DEEP * 1.6, 1.2, 33, 28.5, 13, '#a9a49b', { rough: 0.08 }), round(0, 0, 1, 1.9, 28.4, 27.4, 13, '#86a052', { rough: 0.03 }), ...[[31, 12, 5, 2], [-30, 14, 6, 3], [-24, -25, 6, 4]].map(([x, z, r, h]) => round(x, z, DEEP * 1.6, h, r, r * 0.5, 7, '#9b958c', { rough: 0.13 })));
  tier(22, 0, 8, 14); tier(14.5, 8, 17, 14);
  blocks.push(round(0, 0, 17, 25, 9.5, 9, 12, W[1]), round(0, 0, 25, 26, 10, 10, 12, W[2]), round(0, 0, 26, 30, 9.4, 7.6, 12, T), round(0, 0, 30, 33, 7.6, 4.6, 12, T2)); for (let i = 0; i < 12; i++) win(0, 0, 19, ((i + 0.5) / 12) * TAU, 9.1, 3.6);
  tower(0, 0, 30, 47, 4.2, 15); tower(16, 11, -2, 24, 3.6, 10); tower(-17, 9, -2, 29, 3.9, 11); tower(-9, -17, -2, 34, 3.8, 12); tower(14, -14, -2, 20, 4.2, 0, true); tower(6.5, 12, 8, 26, 2.4, 8); tower(-11, 3.5, 17, 35, 2.4, 8);
  // a tower that stands in the water, with a bridge to it
  tower(47, 4, DEEP * 1.6, 17, 4, 0, true);
  for (let i = 0; i < 3; i++) { const x = 24.5 + i * 7.6; blocks.push(box(x, 4, 7.4, 8.6, 3.85, 1.7, W[1]), ...[-1, 1].map((s) => box(x, 4 + s * 1.55, 8.6, 9.7, 3.85, 0.18, W[2]))); if (i) blocks.push(box(x - 3.8, 4, DEEP * 1.6, 4.4, 0.8, 1.5, W[0]), box(x - 3.8, 4, 4.4, 7.4, 0.8, 1.5, W[0], { taper: [3.4, 1] })); }
  // gate and stairs to the water, boats
  blocks.push(box(0, 21.4, 0, 9.6, 4.4, 2, W[2]), gable(0, 21.4, 9.6, 9.7, 0.1, 0.1, W[0]), box(0, 21.4, 9.6, 14, 5, 2.4, T, { taper: [0.04, 1] }), front(0, 23.4, 2, 4.6, 1.7, '#6b4a35'), front(0, 23.45, 6.6, 1, 1.1, '#6b4a35')); glow.push(...[-3.1, 3.1].map((x) => front(x, 23.6, 4, 1.2, 0.3, LIT)));
  for (let i = 0; i < 6; i++) blocks.push(box(0, 24.5 + i * 1.35, DEEP, 1.9 - i * 0.36, 4.6, 0.8, W[i % 2])); blocks.push(...rowboat(8, 34, 0.3, '#f0e4c6'), ...rowboat(-7.5, 36, -0.5, '#8a3f3a'));
  blocks.push(...[[23.8, 0.7], [23.8, 1.05], [24, 2.0], [24, 2.35], [24, 3.6], [24.4, 5.2], [24, 5.7]].map(([r, a]) => round(cos(a) * r, sin(a) * r, 1.6, 8 + sin(a * 9), 1.1, 0.1, 7, '#4f7440')));
  return { blocks, glow, lights: [{ x: 0, y: 10, z: 0, r: 34 }, { x: 0, y: 34, z: 0, r: 22 }, { x: 47, y: 10, z: 4, r: 13 }] };
}
