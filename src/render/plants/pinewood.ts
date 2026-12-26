import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, loft, part, tube, type Part } from '../geometry';
import { cone, cos, farTrunk, round, sin, stone, type PlantModel } from './parts';

/* The Pine forest: cool and pointed, with bare red trunks above it. */

const tier = (r: number, h: number, foot: number, c: string, i: number, sides = 8) => cone(r, h, foot + h / 2, c, sides, { rot: [0, i * 0.9, 0], jitter: 0.12, id: i, vary: 0.16 });
/** Tall and narrow, with branches almost to the ground. 12.5 m. */
const spruce = (): Part[] => [
  part(loft([[0, -1.5, 0.42], [0, 2, 0.26]], 5), '#5b4336'),
  tier(1.95, 3.1, 0.9, '#24483f', 0), tier(1.7, 3, 2.9, '#2b5446', 1), tier(1.4, 2.9, 4.9, '#32604d', 2), tier(1.08, 2.8, 6.9, '#3a6c54', 3), tier(0.74, 3.6, 8.9, '#457a5b', 4, 7),
];
/** Old Scots pine: a bare reddish trunk under a flat, broken crown. 15 m. */
const scots = (d = 1): Part[] => [
  part(loft([[0, -1.5, 0.75], [0, 1, 0.48], [0.18, 3.6, 0.41]], d ? 5 : 4), '#6d4a3a'), ...(d ? [part(loft([[0.18, 3.6, 0.41], [0.23, 5.4, 0.36]], 5), '#935439')] : []),
  part(loft(d ? [[0.23, 5.4, 0.36], [0.1, 8, 0.3], [0.5, 11, 0.22], [0.4, 13.2, 0.1]] : [[0.18, 3.6, 0.41], [0.1, 8, 0.3], [0.4, 13.2, 0.12]], d ? 5 : 4), '#b5683f'),
  ...([[0.12, 7.6, 2.9, 9.7, 0.6], [0.2, 9, -2.5, 11, -0.9], [0.3, 9.8, 0.9, 11.6, 2.4], [0.1, 6.4, -1.3, 7.4, 0.9]] as const).slice(0, d ? 4 : 2).map(([x, y, tx, ty, z]) => tube([[x, y, 0.17], [tx, ty, 0.06, z]], '#a9603b', 3)),
  ...([[3, 10.1, 0.6, 1.9, 0.85, '#48724a'], [-2.7, 11.4, -0.9, 2.1, 0.95, '#4f7c4e'], [0.9, 12, 2.4, 1.7, 0.8, '#48724a'], [0.5, 13.7, -0.3, 2.3, 1.1, '#649058'], [1.7, 12.7, -1.4, 1.5, 0.75, '#58864f']] as const).map(([x, y, z, wide, tall, c]) => leaves([x, y, z], wide, tall * (d ? 1 : 1.12), c, d)),
];
/** Small and crooked, on wet ground. 4.3 m. */
const bogpine = (): Part[] => [
  part(loft([[0, -0.8, 0.2], [0.5, 1, 0.14], [0.1, 2.3, 0.1], [0.7, 3.8, 0.04]], 5), '#8f6248'), tube([[0.2, 1.9, 0.07], [-0.8, 2.5, 0.03, 0.3]], '#8f6248', 4),
  leaves([0.75, 3.8, 0], 0.85, 0.5, '#6f9154', 0), leaves([-0.85, 2.7, 0.3], 0.7, 0.4, '#5d8250', 0), leaves([0.5, 2.9, -0.5], 0.65, 0.36, '#66894f', 0),
];
/** A rock under a cap of moss. */
const boulder = (): Part[] => [
  stone('#8a8886'), part(new THREE.IcosahedronGeometry(0.5, 0), '#7b7a79', { at: [1.25, -0.1, 0.4], jitter: 0.05 }),
  part(new THREE.IcosahedronGeometry(1, 1), '#6f9440', { scale: [1.08, 0.62, 0.88], at: [-0.08, 0.42, -0.03], jitter: 0.13, id: 9, vary: 0.2 }),
];
const blueberry = (): Part[] => [
  leaves([0, 0.22, 0], 0.62, 0.38, '#4d7d45', 0), leaves([0.55, 0.16, 0.25], 0.42, 0.28, '#5c8d4a', 0), leaves([-0.3, 0.16, 0.48], 0.4, 0.27, '#447340', 0),
  ...round(5, (a, i) => part(new THREE.OctahedronGeometry(0.055), '#4a56a0', { at: [cos(a) * 0.42 + 0.08, 0.42 - (i % 2) * 0.06, sin(a) * 0.36 + 0.1] })),
];
const cotton = (): Part[] => [
  ...round(4, (a, i) => part(new THREE.ConeGeometry(0.035, 0.95 - (i % 2) * 0.2, 3), '#8a9a58', { at: [cos(a) * 0.16, 0.44, sin(a) * 0.16], rot: [0, 0, -cos(a) * 0.16] })),
  ...round(4, (a, i) => part(new THREE.IcosahedronGeometry(0.13, 0), '#fbf8f0', { at: [cos(a) * 0.26, 0.92 - (i % 2) * 0.16, sin(a) * 0.26], scale: [1, 1.25, 1] })),
];

export const PINEWOOD = {
  spruce: { near: spruce(), far: [cone(1.85, 7.2, 4.4, '#2b5547', 5, { vary: 0.16 }), cone(1.1, 6.6, 9.2, '#3d7056', 5, { rot: [0, 0.6, 0], vary: 0.16 })] },
  scots: {
    near: scots(), mid: scots(0),
    far: [farTrunk(0.22, 0.5, 12, '#9a5a3c', [0.2, 5.5, 0]), leaves([0.1, 11, 0], 4.4, 1.3, '#4b7749', 0), leaves([0.6, 13.5, 0], 2.7, 1.4, '#5f8b55', 0)],
  },
  bogpine: { near: bogpine(), far: [farTrunk(0.08, 0.18, 3.6, '#8f6248', [0.3, 1.7, 0]), leaves([0.4, 3.5, 0], 1.1, 0.8, '#66894f', 0)] },
  boulder: { near: boulder(), far: [part(new THREE.IcosahedronGeometry(1.08, 0), '#788553', { scale: [1.25, 0.95, 1], vary: 0.2 })] },
  blueberry: { near: blueberry() },
  cotton: { near: cotton() },
} satisfies Partial<Record<PlantKind, PlantModel>>;
