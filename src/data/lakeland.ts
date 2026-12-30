import { box, cos, DEEP, limb, round, sin, thin, type Block, type Crown, type Extra, type Knot, type Log } from './blocks';
import type { Fire, Light, Ribbon, Smoke } from './landmarks';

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
  const mesh = (k: number, way: boolean): Log => { const at = (s: number): Knot => { const u = way ? k : s, v = way ? s : k; return [net.x + u * net.r, net.y + 0.6 - 1.9 * (1 - u * u) * (1 - v * v), net.z + v * net.r, 0.05]; }; return { path: [-1, -0.33, 0.33, 1].map(at), sides: 3, color: '#d9d2b8' }; };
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
    logs: [line([3.4, 5, 1], tip, 0.16, WOOD), line([5.6, 7.4, 1], [5.9, 3.9, 1], 0.2, BEAM), ...corners.map((c) => line(tip, c, 0.06, '#7a6a55')), ...corners.map((c, i) => line(c, corners[(i + 1) % 4], 0.1, WOOD)), ...[-0.5, 0, 0.5].flatMap((k) => [mesh(k, true), mesh(k, false)]), line(tip, [5.4, 4.2, 1], 0.05, '#7a6a55')],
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
