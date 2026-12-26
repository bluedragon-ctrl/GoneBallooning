import * as THREE from 'three';
import { box, limb, ring, round, thin, type Block } from '../src/data/blocks';
import { part, type Triple } from '../src/render/geometry';

/** Drafts of the landmarks of the Marshes, approved by the user and to be built next. In metres; water lies at y = 0 and they face +z. */
const { cos, sin } = Math;
const MOSS = ['#6d8a3c', '#587537'];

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
const lamp = (x: number, z: number, from: number, y: number) => ({ rope: [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.02, y + 0.3, 0.42, 0.1, 6, '#3a3735', thin), round(x, z, y - 1.05, y - 0.9, 0.36, 0.36, 6, '#3a3735', thin)], light: round(x, z, y - 0.9, y, 0.3, 0.34, 6, HAG_GLOW, thin) });
const charm = (x: number, z: number, from: number, y: number) => [box(x, z, y, from, 0.05, 0.05, LOG, thin), round(x, z, y - 0.6, y, 0.26, 0.36, 6, BONE, thin), box(x, z, y - 1.5, y - 0.6, 0.07, 0.07, BONE, thin)];

export interface Draft { blocks: Block[]; glow: Block[]; lights: { x: number; y: number; z: number; r: number }[]; smoke: { x: number; y: number; z: number; color: string } }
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

export const boat = () => part(new THREE.CylinderGeometry(1.3, 1, 0.55, 8), '#5d4c3f', { scale: [2, 1, 0.75], at: [0, 0.1, 0] });
