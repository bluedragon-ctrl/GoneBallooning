import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, loft, part, tube, type Part } from '../geometry';
import { cos, post, sin, type PlantModel } from './parts';

/* The Dry steppe: few plants, in patches far apart. */

/** A fountain of thin stems with soft, silvery plumes that all lean a little downwind. */
const featherGrass = (): Part[] => [
  ...Array.from({ length: 3 }, (_, i) => part(new THREE.ConeGeometry(0.09, 0.62, 3), i % 2 ? '#b5ab6c' : '#a39c5e', { at: [cos(i * 2.1) * 0.15, 0.27, sin(i * 2.1) * 0.15], rot: [sin(i * 2.1) * 0.3, 0, -cos(i * 2.1) * 0.3] })),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = i * 1.571 + 0.4, x = cos(a), z = sin(a), h = 0.95 + (i % 3) * 0.16, out = (r: number) => 0.1 + x * r + r * 0.55;
    return part(loft([[out(0.05), 0.25, 0.015, z * 0.05], [out(0.16), h * 0.72, 0.085, z * 0.17], [out(0.34), h, 0.075, z * 0.36], [out(0.56), h * 1.02, 0.008, z * 0.58]], 3), i % 2 ? '#f3ecd6' : '#e6dcbb');
  }),
];

/** A low, grey-green cushion with a few spikes. */
const wormwood = (): Part[] => [
  leaves([0, 0.2, 0], 0.5, 0.36, '#8f9c80', 0), leaves([0.42, 0.14, 0.22], 0.34, 0.27, '#a3ad90', 0), leaves([-0.3, 0.12, -0.3], 0.32, 0.25, '#7f8d74', 0),
  ...Array.from({ length: 5 }, (_, i) => part(new THREE.ConeGeometry(0.05, 0.5, 3), '#b9bf9c', { at: [cos(i * 2.4) * 0.26, 0.6, sin(i * 2.4) * 0.26], rot: [sin(i * 2.4) * 0.3, 0, -cos(i * 2.4) * 0.3] })),
];

/** Saxaul: a wide bush of crooked, pale stems that end in brooms of thin grey-green twigs. */
const saxaul = (): Part[] => Array.from({ length: 6 }, (_, i) => {
  const a = i * 1.047 + (i % 2) * 0.3, c = cos(a), s = sin(a), k = [1, 0.75, 0.9, 0.7, 1.05, 0.8][i], ring = (r: number, y: number, b: number, w: number) => [c * r - s * b, y * k, w, s * r + c * b] as const;
  const broom = (r: number, y: number, b: number, w: number, h: number, color: string) => { const [x, yy, , z] = ring(r, y, b, 0); return part(new THREE.ConeGeometry(w, h, 5), color, { rot: [Math.PI + s * 0.45, 0, -c * 0.45], at: [x, yy, z], jitter: 0.08, id: i, vary: 0.22 }); };
  return [
    part(loft([ring(0.1, -0.5, 0, 0.2), ring(0.55, 0.45, 0.22, 0.15), ring(0.85, 1.2, -0.12, 0.1), ring(1.35, 1.9, 0.05, 0.04)], 4), i % 2 ? '#b3a188' : '#9c8a73'),
    broom(1.4, 2.35, 0.05, 0.5, 1.5, i % 2 ? '#94a077' : '#828f68'), broom(1, 1.75, -0.45, 0.36, 1.1, '#a4ae86'),
  ];
}).flat();

/** A lone elm: a short, thick trunk under a tall, uneven crown that reaches low, thinner on the windward side. */
const elm = (): Part[] => [
  tube([[-0.1, -1.6, 0.95], [0, 0.5, 0.62], [0.2, 2, 0.5], [0.4, 4.6, 0.3]], '#6f5b4b', 7),
  ...([[2.2, 4.6, 0.8], [-1.6, 4.4, -0.8], [0.6, 4.4, 1.9]] as const).map(([x, y, z]) => tube([[0.15, 1.9, 0.3], [x * 0.5, 3.1, 0.22, z * 0.5], [x, y, 0.1, z]], '#77624f', 4)),
  leaves([-1.5, 4.9, -0.7], 1.9, 1.7, '#56683a', 0), leaves([2.5, 4.9, 0.7], 2.3, 1.9, '#5f7340'), leaves([0.6, 4.7, 2], 1.9, 1.6, '#5a6c3b', 0), leaves([0.9, 5.2, -2], 2, 1.8, '#62763f', 0),
  leaves([0.6, 7.3, 0.1], 2.5, 2.5, '#74884a'), leaves([1.7, 8.8, -0.3], 1.6, 1.6, '#889b57', 0),
];

/** Flat stones, one on another, worn round by wind and sand. */
const flatStones = (): Part[] => ([[0, 0.15, 0, 1.7, 0.7, '#a08d78'], [0.25, 0.62, 0.1, 1.35, 0.42, '#b6a28a'], [-0.1, 0.95, 0, 0.85, 0.32, '#c4b299'], [1.35, 0.02, 0.75, 0.7, 0.4, '#a8957f']] as const).map(([x, y, z, r, h, c], i) =>
  part(new THREE.CylinderGeometry(r * 0.86, r, h, 7), c, { at: [x, y, z], rot: [0.03 * i, i * 1.3, 0.05], scale: [1.25, 1, 0.9], jitter: 0.09, id: i, vary: 0.16 }));

export const STEPPE = {
  featherGrass: { near: featherGrass() },
  wormwood: { near: wormwood() },
  saxaul: { near: saxaul(), far: [part(new THREE.CylinderGeometry(0.9, 0.3, 1.6, 4, 1, true), '#a39179', { at: [0, 0.6, 0] }), leaves([0, 2, 0], 1.95, 1.1, '#8c9871', 0)] },
  elm: { near: elm(), far: [post(0.4, 0.7, 4, '#6f5b4b', [0.1, 1.6, 0]), leaves([0.6, 5, 0], 4, 2, '#5d7040', 0), leaves([0.9, 8, 0], 2.7, 2.7, '#778b4c', 0)] },
  slab: { near: flatStones(), far: [part(new THREE.CylinderGeometry(1.2, 1.7, 1, 6), '#b09b84', { scale: [1.25, 1, 1], at: [0.1, 0.4, 0], vary: 0.16 })] },
} satisfies Partial<Record<PlantKind, PlantModel>>;
