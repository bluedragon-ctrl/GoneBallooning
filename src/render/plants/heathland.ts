import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, loft, moved, part, tube, type Part, type Triple } from '../geometry';
import { cos, farTrunk, round, sin, type PlantModel } from './parts';

/* The Heath: low cushions under a large sky, and single trees bent by the wind. */

interface HeatherTones { low: string; mid: string; spikes: readonly string[] }
const BLOOMING: HeatherTones = { low: '#79665a', mid: '#90607f', spikes: ['#c07aa6', '#b06a98', '#cf90b8'] };
const OLD: HeatherTones = { low: '#565a38', mid: '#6a6a40', spikes: ['#7f7c4a', '#8c7650', '#74744a'] };
/** Low cushions of heather covered with short, upright sprigs, 3 m wide. */
const heather = (t: HeatherTones): Part[] => {
  const cushions = [[0, 0, 0.85, 0.42], [1, 0.5, 0.7, 0.34], [-0.75, 0.75, 0.72, 0.36]] as const;
  return [
    ...cushions.map(([x, z, wide, tall], i) => leaves([x, 0.14, z], wide, tall, i % 2 ? t.mid : t.low, 0)),
    ...cushions.flatMap(([x, z, wide, tall], n) => round(n ? 4 : 6, (a, i) => { const r = wide * [0.75, 0.3, 0.55][i % 3]; return part(new THREE.ConeGeometry(0.21, 0.42 + (i % 3) * 0.07, 3, 1, true), t.spikes[(i + n) % 3], { rot: [sin(a) * r * 0.6, 0, -cos(a) * r * 0.6], at: [x + cos(a) * r, 0.2 + tall * 1.1 - r * 0.3, z + sin(a) * r] }); })),
  ];
};

/** The same from more than 230 m away: open cushions of six sides, each with a few larger sprigs. */
const farHeather = (t: HeatherTones): Part[] => ([[0, 0, 0.98, 0.62], [1, 0.5, 0.8, 0.52], [-0.75, 0.75, 0.82, 0.54]] as const).flatMap(([x, z, wide, tall], n) => [
  part(new THREE.ConeGeometry(wide, tall, 6, 1, true), n % 2 ? t.mid : t.low, { at: [x, tall / 2, z], vary: 0.2 }),
  ...round(n ? 1 : 2, (a, i) => part(new THREE.ConeGeometry(0.42, 0.5, 3, 1, true), t.spikes[(i + n) % 3], { at: [x + cos(a) * 0.4, tall * 0.8, z + sin(a) * 0.4] })),
]);

/** Gorse: a dense, spiny bush, dark below and full of yellow flowers. 2.3 m. */
const gorse = (): Part[] => [
  leaves([0, 0.7, 0], 1.15, 1, '#3f5c35', 0), leaves([0.95, 0.55, 0.4], 0.8, 0.75, '#4a6a3a', 0), leaves([-0.75, 0.55, 0.6], 0.8, 0.78, '#456437', 0), leaves([0.1, 1.45, -0.1], 0.82, 0.75, '#4f7040', 0),
  ...round(34, (a, i) => { const up = (i % 5) / 4, r = 1.5 - up * up * 0.95; return part(new THREE.OctahedronGeometry(0.21 - (i % 3) * 0.025), i % 3 ? '#f2c230' : '#ffdb57', { at: [cos(a * 13) * r + 0.08, 0.6 + up * 1.5, sin(a * 13) * r * 0.92 + 0.12], scale: [1, 1.15, 1] }); }),
];

/** A pine that has stood in the wind all its life. It leans and streams towards +x. 8 m. */
const windPine = (): Part[] => [
  tube([[-0.5, -1.5, 0.7], [-0.4, 0.6, 0.45], [0.2, 2.6, 0.34], [1.3, 4.6, 0.26], [2.9, 6.2, 0.14], [4.4, 6.9, 0.05]], '#8a5b46', 6),
  tube([[0.6, 3.4, 0.17], [2, 4.1, 0.1, 0.8], [3.4, 4.4, 0.03, 1]], '#7a4f3d', 3), tube([[1, 4.2, 0.14], [2.2, 5.1, 0.08, -0.9], [3.3, 5.5, 0.03, -1.2]], '#7a4f3d', 3), tube([[0, 2.2, 0.1], [-0.9, 2.9, 0.02, 0.2]], '#7a4f3d', 3),
  // tufts that begin round and trail off with the wind
  ...([[0.9, 4.2, 0.9, 3.4, 0.8, '#36583f'], [2, 4.7, 1.5, 2.7, 0.62, '#456f4b'], [0.5, 3.2, -0.5, 2.2, 0.5, '#36583f'], [1.5, 5.2, -1.2, 3.4, 0.82, '#3d6446'], [2.7, 5.7, -0.5, 3.1, 0.7, '#4f7a50'], [1.9, 6.2, 0.4, 3.6, 0.9, '#4a744c'], [3.3, 7, 0, 3.4, 0.72, '#5d8d5a'], [4.3, 6.4, 0.8, 2.5, 0.5, '#456f4b']] as const)
    .map(([x, y, z, long, r, c]) => part(loft([[x - 0.25, y - 0.15, r * 0.45, z], [x + long * 0.2, y + 0.1, r, z, 1.25], [x + long * 0.45, y + 0.42, r * 0.72, z * 1.1, 1.2], [x + long * 0.8, y + 0.55, 0.04, z * 1.2]], 6), c, { jitter: 0.12, id: x + z, vary: 0.22 })),
];

const GRANITE = ['#9c9a98', '#8c8b8c', '#aaa7a2'], LICHEN = ['#c9c9a4', '#b9c0a0', '#d0b86c'];
const block = (at: Triple, wide: number, tall: number, deep: number, c: string, turn: number, id: number): Part => part(new THREE.IcosahedronGeometry(1, 1), c, { at, scale: [wide, tall, deep], rot: [0, turn, 0.04 * (id % 3)], jitter: 0.12, id, vary: 0.14 });
/** Flat stains that lie on the stone. */
const lichen = (at: Triple, r: number, i: number): Part => part(new THREE.IcosahedronGeometry(1, 0), LICHEN[i % 3], { at, scale: [r, r * 0.3, r * 0.8], rot: [0, i, 0], vary: 0.12 });
/** Granite, rounded by the weather: one, or several on top of each other. */
const granite = (stack = false): Part[] => stack ? [
  block([0, 0.5, 0], 1.8, 1, 1.6, GRANITE[1], 0.2, 1), block([0.2, 1.75, 0.05], 1.55, 0.72, 1.35, GRANITE[0], 0.9, 2), block([-0.12, 2.7, 0], 1.3, 0.62, 1.15, GRANITE[2], 0.3, 3),
  lichen([-0.2, 3.22, 0.15], 0.55, 0), lichen([1.1, 2.2, 0.6], 0.42, 1), lichen([-1.2, 1.15, 0.7], 0.45, 2), lichen([0.9, 1.15, 1.1], 0.4, 0),
] : [block([0, 0.35, 0], 1.3, 0.92, 1.05, GRANITE[0], 0.3, 5), block([1, 0.05, 0.5], 0.6, 0.45, 0.5, GRANITE[1], 1, 6), lichen([-0.15, 1.15, 0.2], 0.55, 0), lichen([0.75, 0.85, 0.5], 0.33, 2)];

/** Rowan: a small, light tree with clusters of red berries. 7.5 m. */
const rowan = (d = 1): Part[] => [
  tube([[0, -0.8, 0.32], [0.1, 1.6, 0.2], [-0.1, 3.4, 0.15], [0.15, 5.6, 0.05]], '#8c8078', 5), tube([[0, 2.2, 0.1], [1.4, 4.4, 0.03, 0.7]], '#8c8078', 3), tube([[0, 2.6, 0.1], [-1, 3.8, 0.04, -0.5]], '#8c8078', 3),
  ...([[1.1, 4.3, 0.6, 1.35, 1.1, '#5f8a3d'], [-1, 4.3, -0.4, 1.35, 1.15, '#688f42'], [0.1, 4.6, -1.1, 1.2, 1, '#5f8a3d'], [-0.2, 4.4, 1.1, 1.25, 1, '#6d9645'], [0.1, 6, 0, 1.45, 1.35, '#7fa64e']] as const).map(([x, y, z, wide, tall, c]) => leaves([x, y, z], wide, tall, c, d)),
  ...round(d ? 16 : 8, (a, i) => { const y = 3.7 + (i % 5) * 0.68, r = [2.0, 2.25, 1.75, 1.45, 1.2][i % 5]; return part(new THREE.OctahedronGeometry(d ? 0.31 : 0.36), i % 3 ? '#d8402c' : '#ea6234', { at: [cos(a * 7) * r, y, sin(a * 7) * r], scale: [1.15, 0.8, 1.15] }); }),
];

export const HEATHLAND = {
  heather: { near: heather(BLOOMING), mid: farHeather(BLOOMING) },
  oldHeather: { near: heather(OLD), mid: farHeather(OLD) },
  gorse: { near: gorse(), far: [leaves([0, 0.8, 0.1], 1.55, 1.25, '#5f6d38', 0), leaves([0.1, 1.5, 0], 0.95, 0.75, '#b39f38', 0)] },
  windPine: {
    near: windPine(),
    far: moved([part(loft([[-1.6, -1, 0.5], [-0.9, 2.6, 0.32], [0.9, 5.6, 0.2]], 3), '#8a5b46'), ...([[-0.5, 4, 0.1, 3.9, 1.2, '#3d6446'], [0.7, 6.3, 0, 4.2, 1.35, '#4f7a50']] as const).map(([x, y, z, long, r, c]) => part(loft([[x - 0.25, y - 0.1, r * 0.4, z], [x + long * 0.25, y + 0.1, r, z], [x + long, y + 0.5, 0.05, z]], 4), c, { vary: 0.2 }))], 1.1, 0, 0),
  },
  rowan: { near: rowan(), mid: rowan(0), far: [farTrunk(0.13, 0.24, 4, '#8c8078', [0, 1.8, 0]), leaves([0, 4.5, 0], 2.5, 1.5, '#75803c', 0), leaves([0.1, 6.1, 0], 1.6, 1.45, '#829a48', 0)] },
  granite: { near: granite(), far: [part(new THREE.IcosahedronGeometry(1, 0), '#a2a19a', { scale: [1.4, 1.2, 1.15], at: [0, 0.1, 0], vary: 0.16 })] },
  graniteStack: { near: granite(true), far: [part(new THREE.IcosahedronGeometry(1, 0), '#959494', { scale: [1.8, 1.5, 1.6], at: [0, 0.3, 0], vary: 0.16 }), part(new THREE.IcosahedronGeometry(1, 0), '#a5a39d', { scale: [1.4, 1.1, 1.25], at: [0, 2.35, 0], vary: 0.16 })] },
} satisfies Partial<Record<PlantKind, PlantModel>>;
