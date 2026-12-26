import * as THREE from 'three';
import { box, limb, ring, round, thin, type Block, type Knot } from '../src/data/blocks';
import { leaves, part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, tube } from '../src/render/animals/parts';

/** Drafts for the Marshes, in metres. Water lies at y = 0. Animals face +x, landmarks +z. */
const { cos, sin, PI } = Math, TAU = PI * 2;
const MUD = '#4d4436', WET = '#3b362d', BARK = '#8b7b70', MOSS = ['#6d8a3c', '#587537', '#859a48'];
const cone = (at: Triple, r: number, long: number, c: string, rot: Triple = [0, 0, 0], sides = 4) => part(new THREE.ConeGeometry(r, long, sides), c, { at, rot });
const sprout = (x: number, y: number, z: number, long: number, n = 6) => Array.from({ length: n }, (_, i) => cone([x + cos(i * 2.4) * 0.4, y + long * 0.45, z + sin(i * 2.4) * 0.4], 0.09, long * (0.7 + (i % 3) * 0.2), ['#a3a552', '#b59b55', '#7f9148'][i % 3], [sin(i * 2.4) * 0.2, 0, -cos(i * 2.4) * 0.2]));
const bough = (path: Ring[]) => tube(path, BARK, 5);

/** A: a hulk of mud, moss and roots that stands to its hips in the water. */
export const bogHulk = (): { body: Part[]; eyes: Part[] } => ({
  body: [
    part(leavesOf([[-0.8, -4, 3], [-0.6, 0, 3.3], [0, 3.4, 3.7], [0.5, 6.4, 4], [0.9, 8.4, 3], [1.4, 9.3, 1.4]], 9), MUD, { scale: [1, 1, 1.25], jitter: 0, vary: 0.2 }),
    leaves([-0.9, 8.3, 0], 3.7, 1.9, MOSS[1]), ...both((s) => [leaves([0.1, 8.1, s * 3.9], 2.5, 1.6, MOSS[0]), leaves([-1.6, 5.9, s * 2.4], 2.3, 2.2, MOSS[1])]), leaves([-0.6, 9.6, 0.4], 2.1, 1, MOSS[2]),
    // the head hangs low between the shoulders
    ball(1.75, MUD, [3.9, 7.7, 0], [1.05, 1, 1], 1, 0.12), ball(1.3, WET, [4.5, 6.7, 0], [1.1, 0.62, 1.1], 1, 0.1), leaves([3.5, 8.9, 0], 1.75, 0.8, MOSS[0]), tube([[5.25, 8.35, 0.38, -1.25], [5.65, 8.1, 0.42, 0], [5.25, 8.35, 0.38, 1.25]], WET, 5),
    ...Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * 0.27, long = 2.5 + ((i * 3) % 4) * 0.45 - Math.abs(i - 5) * 0.12; return cone([4.4 + cos(a) * 1.15, 6.5 - long / 2, sin(a) * 1.75], 0.24, long, i % 3 ? '#6b7d3c' : '#6a5a45', [PI, 0, 0]); }),
    ...both((s) => [
      tube([[0.6, 7.7, 1.9, s * 3.6], [1.3, 5.7, 1.45, s * 5.5], [2.6, 3.3, 1.15, s * 6.3], [4.6, 1.8, 1.4, s * 5.9], [6, 0.8, 1.55, s * 5.2]], MUD, 8), leaves([1.6, 5.4, s * 5.9], 1.5, 1.2, MOSS[0]), leaves([4.2, 2.9, s * 6], 1.1, 0.5, MOSS[2]),
      ...[-1, 0, 1, 2].map((i) => tube([[6.3, 1.0, 0.6, s * 5.1 + i * 0.62], [7.8, 0.9, 0.42, s * 4.9 + i * 0.8], [8.7, -0.5, 0.16, s * 4.8 + i * 0.9]], '#6a5a45', 5)),
      ...Array.from({ length: 6 }, (_, i) => cone([1.2 + i * 0.7, 3.9 - i * 0.42, s * (5.9 + (i % 2) * 0.5)], 0.17, 2 + (i % 3) * 0.5, i % 2 ? '#6b7d3c' : '#7d8f45', [PI, 0, 0])),
      bough([[-0.6, 8.6, 0.5, s * 2.2], [-1.4, 11.2, 0.38, s * 3], [-1, 13.2, 0.24, s * 4.2], [-1.6, 15.4, 0.05, s * 4.7]]), bough([[-1.4, 11, 0.28, s * 2.95], [-0.2, 12.5, 0.17, s * 2.1], [0, 14.1, 0.04, s * 2.2]]), bough([[-1.05, 13, 0.18, s * 4.1], [0, 14, 0.1, s * 5.3], [0.2, 15, 0.03, s * 5.6]]), bough([[-1.2, 10.3, 0.26, s * 2.8], [-2.4, 11.6, 0.14, s * 3.9], [-2.6, 13, 0.03, s * 4.3]]),
      ...sprout(-0.2, 9.4, s * 4.3, 2.3), ...sprout(-1.9, 8.8, s * 1.4, 1.9, 4),
    ]),
  ],
  eyes: both((s) => [ball(0.33, '#ffc44d', [5.42, 7.72, s * 0.68], [0.8, 0.75, 1.1])]),
});
function leavesOf(path: Ring[], sides: number) { const p = tube(path, MUD, sides), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); return g; }

/** B: a huge flat beast that lies in the water like an island, with a light on a stalk before its mouth. */
export const lanternMaw = (): { body: Part[]; eyes: Part[]; lamp: Triple } => {
  const SKIN = '#5a6a4a', DARK = '#445240', PALE = '#a9a57c', lamp: Triple = [10.6, 6.2, 0];
  const spine = (path: Ring[], c: string, sides = 9) => part(leavesOf(path, sides), c, { scale: [1, 1, 1.35], vary: 0.18 });
  return {
    lamp,
    body: [
      spine([[-14, -0.3, 0.2], [-11, 0, 0.9], [-7.5, 0.5, 2], [-3.5, 1, 3.3], [0.5, 1.2, 3.6], [3, 1.4, 2.9]], SKIN),
      // jaws, wide open
      part(leavesOf([[1.5, 3.1, 1.6], [4, 3.7, 1.7], [6.6, 4.2, 1.25], [8.1, 4.2, 0.6]], 9), SKIN, { scale: [1, 1, 2.2], vary: 0.16 }), part(leavesOf([[1.5, 0, 1.4], [4.5, -0.1, 1.45], [7.4, 0.1, 1.05], [8.7, 0.3, 0.5]], 9), DARK, { scale: [1, 1, 2.4], vary: 0.16 }),
      ball(1.6, '#6e2f34', [3.4, 1.7, 0], [1.1, 0.95, 1.9], 1), tube([[3.4, 1.5, 0.7], [6, 1.45, 0.65], [7.4, 1.6, 0.3]], '#a34c50', 6, 1.7),
      ...both((s) => [
        ...[[4.6, 3.3], [5.7, 2.95], [6.8, 2.4], [7.7, 1.5], [8.2, 0.5]].map(([x, z], i) => cone([x, 2.75 + i * 0.14, s * z], 0.24, 1.15 - (i % 2) * 0.35, '#efe6c8', [PI, 0, 0], 5)), ...[[5, 3.05], [6.2, 2.6], [7.3, 2], [8.2, 1.05]].map(([x, z], i) => cone([x, 1.55, s * z], 0.23, 1.3 - (i % 2) * 0.4, '#efe6c8', [0, 0, 0], 5)),
        ball(0.95, SKIN, [3.6, 5.3, s * 2], undefined, 1), tube([[1.4, 1, 1.4, s * 4.2], [3.2, 0.6, 1.1, s * 6.2], [5, -0.2, 0.9, s * 6.6]], SKIN, 7), ...[-1, 0, 1].map((i) => tube([[5, -0.1, 0.45, s * 6.6], [6.8, 0.1, 0.2, s * 6.6 + i * 1.1]], PALE, 4)),
      ]),
      tube([[3.9, 5.2, 0.42], [4.6, 7.8, 0.3], [6.6, 9.4, 0.22], [9, 9.2, 0.16], [10.4, 7.8, 0.12], [10.6, 6.8, 0.1]], DARK, 6), cone([10.6, 7, 0], 0.5, 0.6, DARK, [0, 0, 0], 6),
      ...([[-7.5, 2.1, 0.6, 1.7], [-4, 4, -0.8, 2.6], [-1, 4.4, 1.1, 2.4], [-3, 3.4, 2.8, 1.8], [-0.4, 3.9, -2.4, 1.8], [-10.6, 0.8, 0, 1]] as const).map(([x, y, z, r], i) => leaves([x, y, z], r, r * 0.4, MOSS[i % 3])),
      ...sprout(-3.8, 4.8, -1, 2.6), ...sprout(-1.2, 5.2, 1.4, 2.2), ...sprout(-6.6, 2.7, 0.8, 1.9), bough([[-2.4, 4.2, 0.3, -0.4], [-2.8, 7, 0.2, -0.7], [-2.2, 9.4, 0.04, -0.5]]), bough([[-2.75, 6.6, 0.15, -0.65], [-4, 8, 0.03, -1.4]]), bough([[-2.6, 7.3, 0.12, -0.6], [-1.5, 8.3, 0.03, 0.2]]),
    ],
    eyes: both((s) => [ball(0.62, '#e9c24a', [4.1, 5.5, s * 2.25], undefined, 1), ball(0.3, EYE, [4.58, 5.55, s * 2.42], [0.6, 1.2, 0.6])]),
  };
};

/** C: three necks from one body, most of it under water. */
export const hydra = (): { body: Part[]; eyes: Part[] } => {
  const SKIN = '#56705a', BELLY = '#b9b98a', body: Part[] = [], eyes: Part[] = [];
  body.push(tube([[-13, -0.8, 0.3, 2], [-10, 0.3, 0.8, 1.2], [-7.5, -0.6, 1.2, 0.4]], SKIN, 7), tube([[-8, -1.5, 1.5], [-5, 0.7, 2.7], [-1.5, 1.2, 3.3], [1.6, 0.2, 2.6], [3, -2, 1.5]], SKIN, 9), leaves([-3.6, 3.1, 0.3], 2.4, 0.9, MOSS[0]), leaves([-1, 3.9, -0.9], 2, 0.8, MOSS[1]), ...sprout(-3.4, 3.7, 0, 2));
  for (const [z, high, out, turn] of [[-2, 9.5, 3, -0.45], [0.1, 13.5, 2.4, 0.1], [2.1, 7.4, 5, 0.5]] as const) {
    const side = turn * 6, path: Ring[] = [[0, 1.2, 1.6, z * 0.8], [2.6, high * 0.3, 1.15, z + side * 0.3], [1.1, high * 0.62, 0.92, z + side * 0.62], [1.2, high * 0.88, 0.8, z + side * 0.9], [out, high, 0.85, z + side], [out + 1, high - 0.15, 0.8, z + side * 1.08]];
    body.push(tube(path, SKIN, 8), tube(path.slice(1).map(([x, y, r, q]): Ring => [x + r * 0.42, y - r * 0.2, r * 0.72, q]), BELLY, 6));
    for (let i = 0; i < 13; i++) { const k = (i / 13) * 4, n = Math.floor(k), f = k - n, m = (j: number) => (path[n][j] ?? 0) * (1 - f) + (path[n + 1][j] ?? 0) * f; body.push(part(new THREE.ConeGeometry(0.4, 1.3, 4), MOSS[i % 3], { rot: [0, 0, 1], scale: [1, 1, 0.45], at: [m(0) - m(2) * 0.9, m(1) + 0.4, m(3)] })); }
    const [hx, hy, , hz] = path[5], q = hz!;
    body.push(tube([[hx - 0.6, hy + 0.1, 0.8, q], [hx + 0.5, hy + 0.2, 1.05, q], [hx + 1.8, hy, 0.78, q], [hx + 3.2, hy - 0.25, 0.5, q], [hx + 3.6, hy - 0.3, 0.25, q]], SKIN, 8), tube([[hx, hy - 0.8, 0.5, q], [hx + 1.6, hy - 1.35, 0.42, q], [hx + 3, hy - 1.6, 0.2, q]], BELLY, 6), tube([[hx + 0.5, hy - 0.5, 0.45, q], [hx + 2.4, hy - 0.85, 0.3, q]], '#7a3338', 5));
    body.push(...both((s) => [tube([[hx, hy + 0.8, 0.25, q + s * 0.5], [hx - 1.1, hy + 1.5, 0.16, q + s * 0.9], [hx - 2, hy + 1.6, 0.03, q + s * 1.1]], '#d8cfa8', 5), cone([hx + 2.9, hy - 0.85, q + s * 0.3], 0.1, 0.6, '#efe6c8', [PI, 0, 0]), cone([hx + 2, hy - 0.8, q + s * 0.48], 0.09, 0.45, '#efe6c8', [PI, 0, 0])]));
    eyes.push(...both((s) => [ball(0.23, '#ffd35a', [hx + 1.05, hy + 0.55, q + s * 0.78])]));
  }
  return { body, eyes };
};

/* Hag's hut */
const LOG = '#51433a', PLANK = '#6b5b4c', THATCH = '#8a7a4c', OLD = '#73683f', DEAD = '#7d7067', BONE = '#e4dcc4';
export const HAG_GLOW = '#ffa53d';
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
const ladder = (y: number) => [...[-0.6, 0.6].map((s) => box(1.4 + s, 8.6, -2, y, 0.11, 0.11, PLANK, { thin: true, lean: [0, -2.7] })), ...Array.from({ length: Math.floor(y / 0.8) }, (_, i) => box(1.4, 8.6 - (2.7 * (i * 0.8 + 2.4)) / (y + 2), 0.4 + i * 0.8, 0.52 + i * 0.8, 0.6, 0.07, PLANK, thin))];
const punt = (x: number, z: number, turn: number) => [box(x, z, -0.25, 0.45, 2.3, 0.62, '#5d4c3f', { thin: true, turn, taper: [1.15, 1.3] }), box(x, z, 0.4, 0.47, 2.2, 0.5, '#3a302a', { thin: true, turn, taper: [1.1, 1.1] })];
const lamp = (x: number, z: number, from: number, y: number) => ({ rope: [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.02, y + 0.3, 0.42, 0.1, 6, '#3a3735', thin), round(x, z, y - 1.05, y - 0.9, 0.36, 0.36, 6, '#3a3735', thin)], light: round(x, z, y - 0.9, y, 0.3, 0.34, 6, HAG_GLOW, thin) });
const charm = (x: number, z: number, from: number, y: number) => [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.6, y, 0.26, 0.36, 6, BONE, thin), box(x, z, y - 1.5, y - 0.6, 0.07, 0.07, BONE, thin)];

export interface Draft { blocks: Block[]; glow: Block[]; lights: { x: number; y: number; z: number; r: number }[]; smoke: { x: number; y: number; z: number; color: string } }
/** In a giant dead tree that stands on its roots above the water. */
export function hagTree(): Draft {
  const y = 12.6, h = hovel(y), lamps = [lamp(9.6, -0.2, 26, 19.6), lamp(-10.4, 0.6, 28, 20), lamp(7.4, 4.6, 12, 9.6)], up = (k: Knot[]) => limb(k, 7, DEAD);
  return {
    blocks: [
      ...ring(9, (a, i) => { const r = 9.5 + (i % 3) * 1.4, w = 0.75 + (i % 2) * 0.25; return limb([[cos(a) * r, -5, sin(a) * r, w * 0.8], [cos(a) * r * 0.86, 1.2, sin(a) * r * 0.86, w], [cos(a + 0.12) * 5, 5.6, sin(a + 0.12) * 5, w * 1.35], [cos(a) * 1.9, 9.4, sin(a) * 1.9, w * 1.7]], 6, DEAD); }).flat(),
      round(0, -0.5, 8.4, y - 0.6, 3.2, 4.8, 9, DEAD, { rough: 0.05 }),
      ...up([[-0.6, 11, -5.2, 2.3], [-0.2, 18, -6.2, 1.9], [0.8, 25, -5.8, 1.5], [0.2, 31, -4.6, 0.95], [1.4, 37, -4.4, 0.45], [1, 41, -4, 0.08]]),
      ...up([[0.6, 21.5, -5.6, 1.1], [5.2, 23.6, -3.2, 0.8], [9.6, 26, -0.2, 0.5], [11.6, 30, 1, 0.08]]), ...up([[0.2, 24, -5.6, 1.1], [-5.4, 26, -3.4, 0.8], [-10.4, 28, 0.6, 0.45], [-12.6, 32.5, 1.6, 0.08]]), ...up([[0.5, 29.5, -4.8, 0.7], [4.6, 32.6, -5.4, 0.42], [6.2, 37, -5, 0.06]]), ...up([[0.2, 31, -4.6, 0.6], [-3.6, 34, -5, 0.35], [-4.4, 38, -4.4, 0.05]]),
      ...up([[9.4, 25.8, -0.3, 0.35], [10, 28.4, -2.6, 0.05]]), ...up([[-10, 27.8, 0.4, 0.35], [-9.6, 31, 2.6, 0.05]]),
      ...h.blocks, ...ladder(y - 0.3), ...punt(4.6, 11.4, 0.5), ...lamps.flatMap((l) => l.rope), ...charm(-8.2, -1.2, 27.2, 21.6), ...charm(7.2, -1.85, 24.7, 20.4), ...charm(-5.6, 4.6, 12, 9.4), ...charm(-2.4, 5.3, 12, 8.6),
    ],
    glow: [...h.glow, ...lamps.map((l) => l.light)], lights: [{ x: 0, y: y + 3, z: 3, r: 14 }, { x: 9.6, y: 19, z: -0.2, r: 6 }, { x: -10.4, y: 19.5, z: 0.6, r: 6 }], smoke: { x: 3.3, y: y + 12, z: -2.1, color: '#c9c4d6' },
  };
}
/** On two legs of a giant bird, in the middle of the water. */
export function hagLegs(): Draft {
  const y = 17, h = hovel(y), SHIN = '#b08a4a', lamps = [lamp(-5.9, 5.2, y - 0.6, y - 2.6), lamp(6, 5.2, y - 0.6, y - 3.4)];
  return {
    blocks: [
      round(0, 0, y - 3, y - 0.6, 3.4, 6, 9, '#6a5a44', { rough: 0.07 }), ...ring(14, (a, i) => box(cos(a) * 4.8, sin(a) * 4.4, y - 3 - (i % 3) * 0.7, y - 0.8, 0.1, 0.1, i % 2 ? OLD : LOG, { thin: true, lean: [cos(a) * 1.2, sin(a) * 1.2] })),
      ...[[-3, 1.2], [3, -1.4]].flatMap(([x, z]) => [
        ...limb([[x, -2, z + 1, 0.75], [x, 1.2, z + 0.8, 0.62], [x * 1.05, 8.6, z - 3.2, 0.62], [x * 1.05, 9.6, z - 3.4, 0.9]], 7, SHIN), ...limb([[x * 1.05, 9.4, z - 3.3, 0.9], [x, 12, z - 1.4, 1.5], [x * 0.9, y - 1.6, z, 2.2]], 8, '#7a6648', { rough: 0.05 }),
        ...[-0.6, 0, 0.6].flatMap((a) => limb([[x + sin(a) * 4.4, -1, z + 0.9 + cos(a) * 4.4, 0.5], [x + sin(a) * 2.4, 0.7, z + 0.9 + cos(a) * 2.4, 0.7], [x, 1.7, z + 0.8, 0.6]], 6, SHIN)),
      ]),
      ...h.blocks, ...lamps.flatMap((l) => l.rope), ...charm(-2.6, 5.4, y - 0.6, y - 3.2), ...charm(3.4, 5.5, y - 0.6, y - 2.4), ...Array.from({ length: 9 }, (_, i) => box(1.4, 6, y - 1.6 - i * 0.95, y - 1.48 - i * 0.95, 0.6, 0.08, PLANK, thin)), ...[-0.6, 0.6].map((s) => box(1.4 + s, 6, y - 9.6, y - 0.5, 0.05, 0.05, LOG, thin)),
    ],
    glow: [...h.glow, ...lamps.map((l) => l.light)], lights: [{ x: 0, y: y + 3, z: 3, r: 14 }], smoke: { x: 3.3, y: y + 12, z: -2.1, color: '#c9c4d6' },
  };
}

/* Fallen trees */
/** A trunk that lies along a line, thinner towards its end; moss on top. */
function lying(from: Triple, to: Triple, r0: number, r1: number, n = 5): Block[] {
  const at = (k: number) => from.map((v, i) => v + (to[i] - v) * k), turn = -Math.atan2(to[2] - from[2], to[0] - from[0]), half = Math.hypot(to[0] - from[0], to[2] - from[2]) / n / 2 + 0.12;
  return Array.from({ length: n }, (_, i) => { const [x, y, z] = at((i + 0.5) / n), r = r0 + ((r1 - r0) * (i + 0.5)) / n; return [box(x, z, y - r, y, half, r * 0.55, '#6b5d52', { turn, taper: [1, 1.8] }), box(x, z, y, y + r * 0.95, half, r, DEAD, { turn, taper: [1, 0.55] }), ...(Math.sin(i * 1.1 + r0) > -0.35 && i < n - 1 ? [box(x, z, y + r * 0.8, y + r * 1.08, half * 0.95, r * 0.6, MOSS[Math.floor(i / 3) % 2], { turn, taper: [1, 0.5], thin: true })] : [])]; }).flat();
}
const rootPlate = (x: number, y: number, r: number) => [box(x, 0, y - r * 0.55, y + r * 0.6, 0.9, r * 0.6, '#574a3d', { rough: 0.12 }), ...[0.35, 0.8, 1.3, 1.85, 2.35, 2.8].flatMap((a, i) => { const l = r * (1.15 + (i % 3) * 0.16); return limb([[x - 0.3, y + 0.2, cos(a) * r * 0.25, 0.75], [x - 0.9, y + sin(a) * l * 0.6, cos(a) * l * 0.7, 0.42], [x - 1.8, y + sin(a) * l, cos(a) * l, 0.06]], 5, '#6b5d52'); }), ...[-1, 1].flatMap((s) => limb([[x - 1.2, y - r * 1.1, s * r * 0.9, 0.3], [x, y, s * r * 0.3, 0.7]], 5, '#6b5d52'))];
export const fallenTrees = (): Block[] => [
  ...rootPlate(-13, 2.6, 4.6), ...lying([-13, 2.5, 0], [15, 0.7, 2.5], 1.75, 0.8, 18), ...limb([[2, 2.4, 1.3, 0.6], [3.4, 5.4, 3, 0.4], [3, 8.4, 4, 0.05]], 5, DEAD), ...limb([[7, 1.8, 1.8, 0.5], [8.6, 4.6, 0, 0.3], [10.4, 6.8, -0.6, 0.05]], 5, DEAD), ...limb([[-3.4, 3, 0.6, 0.55], [-4.4, 5.4, -1.2, 0.3], [-4, 7.6, -1.8, 0.05]], 5, DEAD), ...limb([[13, 1, 2.4, 0.4], [15.6, 3.4, 4.4, 0.05]], 5, DEAD),
  ...lying([-5, 0.5, 12], [7, 3.8, -9], 0.95, 0.5, 16), ...limb([[5.4, 3.7, -6.2, 0.35], [6.2, 6, -8, 0.05]], 5, DEAD), ...round2(-9, -8),
];
const round2 = (x: number, z: number) => [round(x, z, -5, 4.2, 1.25, 0.95, 7, DEAD, { rough: 0.05 }), ...[0, 2, 4].map((a) => round(x + cos(a) * 0.5, z + sin(a) * 0.5, 4.1, 5.6 + sin(a), 0.42, 0.04, 4, '#a08f7c'))];

/* Rare plants */
/** A giant water lily, its leaves wide enough to stand on. */
export const moonLily = (): { plant: Part[]; flower: Part[] } => ({
  plant: ([[0, 0, 2.7], [4.6, 1.6, 2.1], [-3.6, 3.2, 1.8], [-3.2, -3.4, 2.2], [2.4, -4, 1.6]] as const).flatMap(([x, z, r], i) => [part(new THREE.CylinderGeometry(r, r * 0.96, 0.08, 14), i % 2 ? '#5d9150' : '#6da05a', { at: [x, 0.12, z] }), part(new THREE.CylinderGeometry(r * 1.07, r, 0.38, 14, 1, true), '#8a5a5a', { at: [x, 0.3, z] }), part(new THREE.CylinderGeometry(r, r * 1.07, -0.38, 14, 1, true), '#7fae62', { at: [x, 0.3, z] })]),
  flower: [...[[9, 1.15, 1.9, '#f49ac0'], [8, 0.8, 1.9, '#fbc4da'], [6, 0.42, 1.7, '#fff4f8']].flatMap(([n, tilt, long, c], k) => Array.from({ length: n as number }, (_, i) => { const a = ((i + k * 0.5) / (n as number)) * TAU, t = tilt as number, l = long as number; return part(new THREE.OctahedronGeometry(1, 0), c as string, { scale: [0.36, l / 2, 0.12], rot: [t, a, 0], at: [sin(a) * sin(t) * l * 0.5, 0.35 + cos(t) * l * 0.5, cos(a) * sin(t) * l * 0.5] }); })), ball(0.32, '#ffd75e', [0, 0.65, 0], undefined, 1)],
});
/** A sundew taller than a person, red hairs with shining drops. */
export const giantSundew = (): Part[] => {
  const out: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 1.3 + (i % 3) * 0.55, h = 2.1 + ((i * 2) % 5) * 0.5, X = cos(a), Z = sin(a), c: Triple = [X * r * 1.25, h + 0.35, Z * r * 1.25];
    out.push(tube([[X * 0.15, 0, 0.13, Z * 0.15], [X * r * 0.55, h * 0.6, 0.09, Z * r * 0.55], [X * r, h, 0.07, Z * r]], '#8fa04c', 5), ball(0.48, '#b7a54e', c, [1, 0.55, 1], 1));
    for (let j = 0; j < 16; j++) { const v = 1 - (j / 15) * 1.35, q = Math.sqrt(1 - v * v), b = j * 2.4, d: Triple = [cos(b) * q, v * 0.8, sin(b) * q], end = d.map((e, k) => c[k] + e * 0.95) as [number, number, number]; out.push(tube([[c[0] + d[0] * 0.4, c[1] + d[1] * 0.25, 0.03, c[2] + d[2] * 0.4], [end[0], end[1], 0.018, end[2]]], '#c9343f', 3), ball(0.085, j % 3 ? '#ff6b5e' : '#ffd9c9', end)); }
  }
  out.push(tube([[0, 0, 0.09], [0.1, 3, 0.07], [-0.1, 5.2, 0.05], [0.5, 5.7, 0.03]], '#a3a552', 5), ...[0, 1, 2, 3].map((i) => ball(0.24, '#f7eef0', [-0.02 + i * 0.16, 4.7 + i * 0.32 - (i === 3 ? 0.25 : 0), i % 2 ? 0.16 : -0.16])));
  return out;
};

export const boat = () => part(new THREE.CylinderGeometry(1.3, 1, 0.55, 8), '#5d4c3f', { scale: [2, 1, 0.75], at: [0, 0.1, 0] });
export const mound = () => part(new THREE.CylinderGeometry(2.6, 4.2, 1.3, 10), '#6d7443', { at: [0, -0.5, 0], jitter: 0.2 });
export const HERON = { coat: '#8f9ba8', wings: '#4a5462', legs: '#8a7a4e', bill: '#d9a441' }, WHITE = { coat: '#fbf8f0', tail: '#ece6da', legs: '#6b6470', bill: '#d9a441', crown: '#e0503c' };

/* Ducks, about 1 m long: larger than life, or they could not be seen from the balloon. */
export interface Duck { coat: string; back: string; breast: string; head: string; collar: string; bill: string; tail: string }
export const DRAKE: Duck = { coat: '#c3c4c2', back: '#8d8378', breast: '#6e4030', head: '#2f7a58', collar: '#f7f4ec', bill: '#e0b43c', tail: '#2f2d35' };
export const HEN: Duck = { coat: '#a98660', back: '#7f6146', breast: '#b8946a', head: '#94734f', collar: '#a98660', bill: '#c98a45', tail: '#cdb48c' };
export function duck(c: Duck, pose: 'swim' | 'up' | 'down'): Part[] {
  const fly = pose !== 'swim', lift = pose === 'up' ? 0.5 : -0.28, hx = fly ? 0.74 : 0.42, hy = fly ? 0.2 : 0.5;
  const plank = (s: number, chords: [number, number, number, number][], color: string): Part => { const t: number[] = []; const p = chords.flatMap(([z, f, b, y]) => [[f, y, s * z], [b, y, s * z]]); for (let i = 0; i + 3 < p.length; i += 2) for (const [a, b, d] of [[0, 1, 2], [1, 3, 2]]) t.push(...p[i + a], ...p[i + b], ...p[i + d], ...p[i + a], ...p[i + d], ...p[i + b]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3)); return part(g, color); };
  return [
    tube([[-0.6, 0.2, 0.04], [-0.42, 0.13, 0.16], [-0.05, 0.08, 0.25], [0.24, 0.1, 0.2]], c.coat, 7), tube([[0.12, 0.09, 0.235], [0.3, 0.12, 0.19], [0.42, 0.18, 0.09]], c.breast, 7), tube([[-0.5, 0.24, 0.07], [-0.1, 0.24, 0.16], [0.18, 0.22, 0.09]], c.back, 6), cone([-0.62, 0.24, 0], 0.09, 0.26, c.tail, [0, 0, 1.25]),
    tube([[0.27, 0.17, 0.12], [hx - 0.07, hy - 0.13, 0.085]], c.collar, 6), ball(0.145, c.head, [hx, hy, 0], [1.12, 1, 0.9], 1), tube([[hx - 0.08, hy - 0.14, 0.095], [hx - 0.02, hy - 0.02, 0.11]], c.head, 6), part(new THREE.BoxGeometry(0.2, 0.045, 0.11), c.bill, { at: [hx + 0.21, hy - 0.04, 0] }),
    ...both((s) => [ball(0.024, EYE, [hx + 0.07, hy + 0.045, s * 0.12]), ...(fly ? [plank(s, [[0.1, 0.22, -0.2, 0.22], [0.5, 0.26, -0.12, 0.22 + lift * 0.5]], c.back), plank(s, [[0.24, -0.06, -0.19, 0.225 + lift * 0.17], [0.5, 0, -0.13, 0.23 + lift * 0.5]], '#4a66c4'), plank(s, [[0.5, 0.26, -0.12, 0.22 + lift * 0.5], [0.85, 0.1, -0.12, 0.22 + lift], [1.02, -0.06, -0.12, 0.22 + lift * 1.2]], c.back)] : [tube([[-0.46, 0.24, 0.03, s * 0.12], [-0.12, 0.2, 0.12, s * 0.17], [0.12, 0.18, 0.04, s * 0.17]], c.back, 5), part(new THREE.BoxGeometry(0.14, 0.06, 0.02), '#4a66c4', { at: [-0.26, 0.2, s * 0.25], rot: [0, 0, -0.1] })])]),
  ];
}
/** An old willow: a thick, leaning, hollow trunk under a crown that hangs down in curtains. About 10 m. */
export const willow = (): Part[] => {
  const LEAF = ['#8fa65a', '#a2b566', '#7b9550'];
  return [
    tube([[-0.5, -1.5, 1.35], [-0.35, 0.4, 0.95], [0.15, 2.4, 0.78], [0.5, 4.2, 0.95]], '#6f6152', 7), part(new THREE.OctahedronGeometry(1, 0), '#2e2722', { scale: [0.32, 0.75, 0.16], at: [0.05, 1.7, 0.74], rot: [0, 0, -0.2] }),
    ...ring(4, (a) => tube([[0.5, 3.8, 0.5], [0.5 + cos(a + 0.5) * 1.6, 5.6, 0.3, sin(a + 0.5) * 1.6], [0.5 + cos(a + 0.5) * 2.4, 7.4, 0.1, sin(a + 0.5) * 2.4]], '#7d6d5b', 4)),
    leaves([0.5, 8.5, 0], 3.1, 1.6, LEAF[1]), ...ring(5, (a, i) => leaves([0.5 + cos(a) * 2.5, 7.3, sin(a) * 2.5], 1.7, 1.5, LEAF[i % 3], 0)),
    ...ring(13, (a, i) => { const r = 3 + (i % 3) * 0.5, long = 3.4 + ((i * 2) % 5) * 0.45; return part(new THREE.CylinderGeometry(0.95, 0.38, long, 5), LEAF[(i * 2) % 3], { rot: [0, -a, 0], scale: [0.7, 1, 1], at: [0.5 + cos(a) * r, 7.6 - long / 2, sin(a) * r], jitter: 0.14, id: i, vary: 0.2 }); }),
  ];
};
