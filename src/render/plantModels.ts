import * as THREE from 'three';
import type { PlantKind } from '../data/biomes';
import { loft, merge, part, type Part, type Triple } from './geometry';

const cone = (r: number, h: number, y: number, c: string, i = 0, n = 7) =>
  part(new THREE.ConeGeometry(r, h, n), c, { at: [0, y, 0], rot: [0, i * 0.7, 0], jitter: 0.1, id: i, vary: 0.14 });
const pine = (a: string, b: string, c: string) => [
  part(new THREE.CylinderGeometry(0.22, 0.34, 1.8, 5), '#7a4d38', { at: [0, 0.9, 0] }),
  cone(2.1, 2.7, 2.6, a), cone(1.65, 2.4, 4.2, b, 1), cone(1.15, 2.3, 5.8, c, 2),
];
const farPine = (a: string, b: string) => [cone(1.9, 3.6, 3, a, 0, 5), cone(1.25, 3.2, 5.3, b, 1, 5)];
const ball = (r: number, detail: number, at: Triple, c = '#ffffff', scale?: Triple) =>
  part(new THREE.IcosahedronGeometry(r, detail), c, { at, scale, jitter: r * 0.09, vary: 0.16, id: r * 9 });
const post = (a: number, b: number, h: number, c: string, at: Triple) => part(new THREE.CylinderGeometry(a, b, h, 5), c, { at });
const blades = (n: number, r: number, h: number, spread: number) => Array.from({ length: n }, (_, i) =>
  part(new THREE.ConeGeometry(r, h * (1 - (i % 3) * 0.16), 3), '#ffffff', {
    at: [Math.cos(i * 2.4) * spread, h * 0.44, Math.sin(i * 2.4) * spread], rot: [0, i, -Math.cos(i * 2.4) * 0.22],
  }));

/** Directions of the oak's branches. */
const OAK = [0.3, 1.7, 2.9, 4.2, 5.3];

const MODELS: Record<PlantKind, { near: Part[]; far?: Part[] }> = {
  pine: { near: pine('#3f7350', '#4a8156', '#58915b'), far: farPine('#3f7350', '#548c59') },
  snowpine: { near: pine('#6f9a92', '#b9d0d2', '#f2f6f7'), far: farPine('#8fb0ac', '#eaf1f3') },
  leafy: {
    near: [post(0.16, 0.28, 2.6, '#8a6a58', [0, 1.3, 0]), ball(1.75, 1, [0, 3.9, 0], '#ffffff', [1, 1.12, 1]), ball(1.05, 0, [1.05, 3.1, 0.45], '#f0eadf'), ball(0.9, 0, [-0.95, 3.3, -0.5], '#e6dfd2')],
    far: [ball(1.95, 0, [0, 3.6, 0], '#f7f3ea', [1, 1.15, 1])],
  },
  oak: {
    near: [
      part(loft([[0, -2, 2.2], [0, 1.5, 1.5], [0.2, 4, 1.2], [0.4, 6.4, 1]], 8), '#7a5a46'),
      ...OAK.map((a, i) => part(loft([[0.4, 4.8 + (i % 2), 0.65], [0.4 + Math.cos(a) * 4.6, 9.5 + (i % 3), 0.3, Math.sin(a) * 4.6]], 5), '#75553f')),
      part(new THREE.IcosahedronGeometry(1, 2), '#5f8f3f', { jitter: 0.06, vary: 0.17, scale: [5.4, 3.9, 5.4], at: [0.4, 13, 0] }),
      ...OAK.map((a, i) => part(new THREE.IcosahedronGeometry(1, 1), ['#6b9a45', '#578639', '#73a34c'][i % 3], { jitter: 0.07, id: i, vary: 0.17, scale: [3.7, 2.7, 3.7], at: [0.4 + Math.cos(a) * 5.2, 10.4 + (i % 3) * 0.7, Math.sin(a) * 5.2] })),
    ],
    far: [post(1, 1.8, 8, '#7a5a46', [0, 3.5, 0]), part(new THREE.IcosahedronGeometry(1, 1), '#639141', { jitter: 0.09, vary: 0.17, scale: [8.4, 4.6, 8.4], at: [0.4, 12.2, 0] })],
  },
  birch: {
    near: [
      part(loft([[0, -0.6, 0.31], [0.4, 8.6, 0.12]], 6), '#eee9df'), ...[1.2, 2.3, 3.9, 5.1].map((y) => post(0.3 - y * 0.018, 0.31 - y * 0.018, 0.22, '#4b4542', [y * 0.045, y, 0])),
      ...([[0.3, 7.2, 0, 1.5, 2.5, '#a9c65a'], [0.9, 5.6, 0.4, 1, 1.4, '#b7d068'], [-0.4, 5.9, -0.5, 1, 1.5, '#9cba50']] as const).map(([x, y, z, wide, tall, c], i) => part(new THREE.IcosahedronGeometry(1, 1), c, { jitter: 0.07, id: i, vary: 0.17, scale: [wide, tall, wide], at: [x, y, z] })),
    ],
    far: [post(0.2, 0.32, 5, '#e6e0d4', [0.1, 2.4, 0]), part(new THREE.IcosahedronGeometry(1, 0), '#a5c257', { vary: 0.16, scale: [1.6, 2.7, 1.6], at: [0.3, 6.9, 0] })],
  },
  acacia: {
    near: [post(0.14, 0.26, 3.4, '#8a6248', [0, 1.7, 0]), ball(2.3, 1, [0, 4, 0], '#ffffff', [1, 0.34, 1]), ball(1.4, 0, [1.1, 3.3, 0.6], '#ece6d8', [1, 0.34, 1])],
    far: [post(0.2, 0.3, 3.2, '#8a6248', [0, 1.6, 0]), ball(2.4, 0, [0, 3.9, 0], '#f7f3ea', [1, 0.36, 1])],
  },
  shrub: {
    near: [ball(0.95, 0, [0, 0.45, 0], '#ffffff', [1, 0.75, 1]), ball(0.65, 0, [0.75, 0.3, 0.3], '#ece6da', [1, 0.8, 1])],
    far: [ball(1.1, 0, [0, 0.4, 0], '#ffffff', [1.1, 0.7, 1])],
  },
  dead: {
    near: [
      part(loft([[0, 0, 0.24], [0.1, 1.8, 0.15], [-0.1, 3.4, 0.08], [0.25, 4.6, 0.02]], 5), '#8b7b70'),
      part(loft([[0.05, 2, 0.08], [0.9, 2.9, 0.05], [1.1, 3.7, 0.01]], 4), '#8b7b70'),
      part(loft([[-0.03, 2.7, 0.07], [-0.8, 3.3, 0.04, 0.4], [-1, 4, 0.01, 0.5]], 4), '#94847a'),
    ],
  },
  reed: { near: [...blades(5, 0.06, 1.9, 0.3), part(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 5), '#7a4a34', { at: [0, 1.95, 0] })] },
  tuft: { near: blades(3, 0.09, 0.75, 0.14) },
  bloom: { near: [part(new THREE.ConeGeometry(0.03, 0.5, 3), '#7f9a48', { at: [0, 0.25, 0] }), part(new THREE.IcosahedronGeometry(0.14, 0), '#ffffff', { at: [0, 0.52, 0] })] },
  rock: {
    near: [part(new THREE.IcosahedronGeometry(1, 1), '#a5948f', { scale: [1.25, 0.92, 1], jitter: 0.2, id: 5, vary: 0.16 }), ball(0.5, 0, [1.25, -0.1, 0.4], '#94837f')],
    far: [part(new THREE.IcosahedronGeometry(1.05, 0), '#a5948f', { scale: [1.25, 0.9, 1], vary: 0.16 })],
  },
};

/** How far plants give way to the wind; those left out stand still. */
export const FLEX: Partial<Record<PlantKind, number>> = {
  pine: 0.011, snowpine: 0.011, oak: 0.004, birch: 0.013, leafy: 0.013, acacia: 0.011, shrub: 0.018, reed: 0.03, tuft: 0.045, bloom: 0.045,
};

/** One detailed and one plain geometry per plant, shared by all chunks. Never dispose these when a chunk unloads. */
export const PLANT_GEOMETRY = Object.fromEntries(Object.entries(MODELS).map(([kind, m]) => {
  const near = merge(m.near);
  return [kind, { near, far: m.far ? merge(m.far) : near }];
})) as Record<PlantKind, { near: THREE.BufferGeometry; far: THREE.BufferGeometry }>;
