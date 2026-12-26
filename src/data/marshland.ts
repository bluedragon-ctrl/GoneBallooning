import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Knot, type Log } from './blocks';
import type { Light, Smoke } from './landmarks';

/* Landmarks of the Marshes. They stand in shallow water, which lies at y = 0. */

/* ---------- Hag's hut ---------- */

const LOG = '#51433a', PLANK = '#6b5b4c', THATCH = '#8a7a4c', OLD = '#73683f', DEAD = '#7d7067', BONE = '#e4dcc4';
const HAG_GLOW = '#ffa53d';
/** The hut itself, its floor at this height. All its walls lean. */
const hovel = (y: number): { blocks: Block[]; glow: Block[] } => ({
  blocks: [
    box(0, 0, y - 0.7, y, 6.4, 5.8, LOG, { rough: 0.04 }), box(-0.4, -0.5, y, y + 5.6, 3.9, 3.4, PLANK, { taper: [1.14, 1.12], lean: [-0.5, 0.2] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(-0.4 + x * 3.9, -0.5 + z * 3.4, y - 0.4, y + 5.7, 0.3, 0.3, LOG, { lean: [-0.5 + x * 0.55, 0.2 + z * 0.4] }))),
    box(-0.9, -0.3, y + 5, y + 6.1, 6, 5.5, OLD, { taper: [0.95, 0.94], rough: 0.05 }), box(-0.9, -0.3, y + 6, y + 9.6, 5.6, 5, THATCH, { taper: [0.6, 0.42], lean: [-0.8, 0], rough: 0.05 }), box(-1.7, -0.3, y + 9.5, y + 13.2, 3.4, 2.1, OLD, { taper: [0.4, 0.4], lean: [-1.6, 0], rough: 0.04 }), box(-3.3, -0.3, y + 13.1, y + 15.8, 1.35, 0.84, THATCH, { taper: [0.08, 0.08], lean: [-2.4, 0.3] }),
    // door, windows, porch roof
    box(1.4, 3.15, y, y + 3, 0.8, 0.15, '#3d3029', { thin: true, lean: [-0.25, 0.3] }), box(1.4, 3.05, y, y + 3.3, 1.08, 0.12, LOG, { thin: true, lean: [-0.28, 0.33] }), box(-1.9, 3.1, y + 1.9, y + 4, 1, 0.12, LOG, { thin: true, lean: [-0.18, 0.24] }),
    box(4.3, -0.5, y + 1.9, y + 4, 0.2, 0.95, LOG, { thin: true, lean: [0, 0.1] }),
    round(3.2, -2.2, y + 4, y + 9.4, 0.5, 0.42, 7, '#4a4644', { lean: [0.7, 0] }), round(3.9, -2.2, y + 9.4, y + 11.4, 0.42, 0.4, 7, '#4a4644', { lean: [-0.6, 0.1] }), round(3.3, -2.1, y + 11.3, y + 11.7, 0.75, 0.6, 7, '#3a3735'),
    // rail with skulls, cauldron
    ...[-5.8, -3.4, 3.6, 5.8].flatMap((x, i) => [box(x, 5.3, y, y + 1.4, 0.13, 0.13, LOG, { thin: true, lean: [(i % 2 ? 1 : -1) * 0.15, 0] }), ...(i % 2 ? [] : [round(x - 0.1, 5.3, y + 1.4, y + 1.95, 0.24, 0.32, 6, BONE, thin)])]), box(-4.6, 5.3, y + 0.95, y + 1.15, 1.2, 0.07, PLANK, thin), box(4.7, 5.3, y + 0.95, y + 1.15, 1.1, 0.07, PLANK, thin),
    round(-4.6, 3.9, y + 0.1, y + 0.7, 0.4, 0.7, 8, '#2d2c30', thin), round(-4.6, 3.9, y + 0.7, y + 1.3, 0.7, 0.58, 8, '#2d2c30', thin),
  ],
  glow: [box(-1.9, 3.18, y + 2.1, y + 3.8, 0.75, 0.14, HAG_GLOW, { thin: true, lean: [-0.14, 0.2] }), box(4.4, -0.5, y + 2.1, y + 3.8, 0.2, 0.7, HAG_GLOW, { thin: true, lean: [0, 0.08] }), round(-4.6, 3.9, y + 1.25, y + 1.36, 0.56, 0.56, 8, '#8fe06a', thin)],
});
const lamp = (x: number, z: number, from: number, y: number) => ({ rope: [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.02, y + 0.3, 0.42, 0.1, 6, '#3a3735', thin), round(x, z, y - 1.05, y - 0.9, 0.36, 0.36, 6, '#3a3735', thin)], light: round(x, z, y - 0.9, y, 0.3, 0.34, 6, HAG_GLOW, thin) });
const charm = (x: number, z: number, from: number, y: number) => [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.6, y, 0.26, 0.36, 6, BONE, thin), box(x, z, y - 1.5, y - 0.6, 0.07, 0.07, BONE, thin)];

/** On two legs of a giant bird, in the middle of the water. */
export function hagHut(): { blocks: Block[]; glow: Block[]; lights: Light[]; smoke: Smoke[] } {
  const y = 17, h = hovel(y), SHIN = '#b08a4a', lamps = [lamp(-5.9, 5.2, y - 0.6, y - 2.6), lamp(6, 5.2, y - 0.6, y - 3.4)];
  return {
    blocks: [
      round(0, 0, y - 3, y - 0.6, 3.4, 6, 9, '#6a5a44', { rough: 0.07 }), ...ring(14, (a, i) => box(cos(a) * 4.8, sin(a) * 4.4, y - 3 - (i % 3) * 0.7, y - 0.8, 0.1, 0.1, i % 2 ? OLD : LOG, { thin: true, lean: [cos(a) * 1.2, sin(a) * 1.2] })),
      ...[[-3, 1.2], [3, -1.4]].flatMap(([x, z]) => [
        ...limb([[x, DEEP, z + 1, 0.8], [x, 1.2, z + 0.8, 0.62], [x * 1.05, 8.6, z - 3.2, 0.62], [x * 1.05, 9.6, z - 3.4, 0.9]], 7, SHIN), ...limb([[x * 1.05, 9.4, z - 3.3, 0.9], [x, 12, z - 1.4, 1.5], [x * 0.9, y - 1.6, z, 2.2]], 8, '#7a6648', { rough: 0.05 }),
        ...[-0.6, 0, 0.6].flatMap((a) => limb([[x + sin(a) * 4.4, -1, z + 0.9 + cos(a) * 4.4, 0.5], [x + sin(a) * 2.4, 0.7, z + 0.9 + cos(a) * 2.4, 0.7], [x, 1.7, z + 0.8, 0.6]], 6, SHIN)),
      ]),
      ...h.blocks, ...lamps.flatMap((l) => l.rope), ...charm(-2.6, 5.4, y - 0.6, y - 3.2), ...charm(3.4, 5.5, y - 0.6, y - 2.4), ...Array.from({ length: 9 }, (_, i) => box(1.4, 6, y - 1.6 - i * 0.95, y - 1.48 - i * 0.95, 0.6, 0.08, PLANK, thin)), ...[-0.6, 0.6].map((s) => box(1.4 + s, 6, y - 9.6, y - 0.5, 0.05, 0.05, LOG, thin)),
    ],
    glow: [...h.glow, ...lamps.map((l) => l.light)], lights: [{ x: 0, y: y + 3, z: 3, r: 14 }], smoke: [{ x: 3.3, y: y + 12, z: -2.1, color: '#c9c4d6' }],
  };
}

/* ---------- Fallen trees ---------- */

const BARK = '#6b5d52', MOSS = ['#6d8a3c', '#587537'];
/** A trunk that lies between two knots: smooth to look at, with plain pieces hidden inside that stop the balloon. */
function lying(from: Knot, to: Knot, n: number, bend: number, mossy: readonly (readonly [number, number])[]): { blocks: Block[]; logs: Log[] } {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]), ux = (to[0] - from[0]) / long, uz = (to[2] - from[2]) / long, turn = -Math.atan2(uz, ux);
  /** A place along it, with the slight bends of a grown trunk. */
  const at = (k: number): Knot => {
    const [x, y, z, r] = from.map((v, i) => v + (to[i] - v) * k), side = bend * sin(k * 5.2);
    return [x - uz * side, y + bend * 0.25 * sin(k * 9), z + ux * side, r * (1 + 0.05 * sin(k * 23))];
  };
  const along = (a: number, b: number, m: number) => Array.from({ length: m + 1 }, (_, i) => at(a + ((b - a) * i) / m));
  return {
    blocks: Array.from({ length: n }, (_, i) => { const [x, y, z, r] = at((i + 0.5) / n); return box(x, z, y - r * 0.68, y + r * 0.66, long / n / 2, r * 0.42, BARK, { turn }); }),
    logs: [
      { path: along(0, 1, 9), sides: 9, color: DEAD },
      ...mossy.map(([a, b], i): Log => { const path = along(a, b, 4); return { path: path.map(([x, y, z, r], j) => { const q = r * [0.45, 0.8, 0.86, 0.78, 0.4][j]; return [x, y + r * 1.09 - q, z, q]; }), sides: 7, color: MOSS[i % 2] }; }),
    ],
  };
}
/** Earth that came up with the roots. */
const SOIL = '#574a3d', plate = (x: number, y: number, r: number): Log => ({ path: [[x - 1.1, y + 0.1, 0, r * 0.42], [x - 0.6, y, 0.1, r * 0.64], [x + 0.4, y, 0, r * 0.62], [x + 1.3, y, 0, r * 0.42]], sides: 9, color: SOIL });
const rootPlate = (x: number, y: number, r: number) => [box(x, 0, y - r * 0.4, y + r * 0.4, 0.8, r * 0.4, SOIL), ...[0.35, 0.8, 1.3, 1.85, 2.35, 2.8].flatMap((a, i) => { const l = r * (1.15 + (i % 3) * 0.16); return limb([[x - 0.3, y + 0.2, cos(a) * r * 0.25, 0.75], [x - 0.9, y + sin(a) * l * 0.6, cos(a) * l * 0.7, 0.42], [x - 1.8, y + sin(a) * l, cos(a) * l, 0.06]], 5, BARK); }), ...[-1, 1].flatMap((s) => limb([[x - 1.2, y - r * 1.1, s * r * 0.9, 0.3], [x, y, s * r * 0.3, 0.7]], 5, BARK))];
/** A giant dead tree with its roots in the air, a second one across it, and the stump of a third. */
export function fallenTrees(): { blocks: Block[]; logs: Log[] } {
  const great = lying([-13, 2.5, 0, 1.8], [15.5, 0.7, 2.5, 0.75], 10, 0.5, [[0.05, 0.3], [0.38, 0.58], [0.66, 0.86]]), second = lying([-5, 0.3, 12, 0.95], [7.4, 4.1, -9.6, 0.42], 9, 0.3, [[0.08, 0.36], [0.62, 0.84]]);
  const branch = (...knots: Knot[]) => limb(knots, 5, DEAD);
  return {
    blocks: [
      ...rootPlate(-13, 2.6, 4.6), ...great.blocks, ...second.blocks,
      ...branch([2, 2.4, 1.3, 0.6], [3.4, 5.4, 3, 0.4], [3, 8.4, 4, 0.05]), ...branch([7, 1.8, 1.8, 0.5], [8.6, 4.6, 0, 0.3], [10.4, 6.8, -0.6, 0.05]), ...branch([-3.4, 3, 0.6, 0.55], [-4.4, 5.4, -1.2, 0.3], [-4, 7.6, -1.8, 0.05]), ...branch([13, 1, 2.4, 0.4], [15.6, 3.4, 4.4, 0.05]), ...branch([5.4, 3.7, -6.2, 0.35], [6.2, 6, -8, 0.05]),
      round(-9, -8, DEEP, 4.2, 1.35, 0.95, 7, DEAD, { rough: 0.05 }), ...[0, 2, 4].map((a) => round(-9 + cos(a) * 0.5, -8 + sin(a) * 0.5, 4.1, 5.6 + sin(a), 0.42, 0.04, 4, '#a08f7c')),
    ],
    logs: [plate(-13, 2.6, 4.6), ...great.logs, ...second.logs],
  };
}
