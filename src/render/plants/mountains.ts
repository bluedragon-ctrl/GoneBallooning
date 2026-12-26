import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, loft, part, type Part } from '../geometry';
import { cone, cos, round, sin, type PlantModel } from './parts';

/* The Mountains. */

/** A slim, airy larch. Its needles are pale, for the tints that make it green or golden. 9.6 m. */
const larch = (): Part[] => [
  part(loft([[0, -1, 0.3], [0.05, 4.5, 0.17], [0, 9.2, 0.04]], 5), '#8f7f78'),
  ...([[1.85, 1.9, 2.5], [1.62, 1.9, 3.9], [1.35, 1.9, 5.3], [1.05, 1.8, 6.7], [0.68, 1.8, 8.2]] as const).map(([r, h, y], i) => cone(r, h, y + 0.5, ['#c9c9b4', '#d9d9c6', '#e6e6d4', '#f0f0e0', '#fbfbf0'][i], 7, { rot: [0.05 * (i % 2 ? 1 : -1), i * 0.8, 0], jitter: 0.16, id: i, vary: 0.2 })),
];
/** Mountain pine: a bush of stems that lie down under the snow and rise at their ends. 2 m. */
const dwarfPine = (): Part[] => [
  leaves([0, 0.6, 0], 1.05, 0.72, '#35563a', 0),
  ...round(6, (a, i) => { const r = 1.05 + (i % 3) * 0.16; return part(loft([[cos(a) * 0.3, 0.1, 0.3, sin(a) * 0.3], [cos(a) * r * 0.8, 0.45, 0.52, sin(a) * r * 0.8], [cos(a) * r, 1.05 + (i % 2) * 0.22, 0.38, sin(a) * r], [cos(a) * r * 1.05, 1.62 + (i % 2) * 0.3, 0.05, sin(a) * r * 1.05]], 5), ['#3f6a42', '#4b7847', '#446f49'][i % 3], { vary: 0.2 }); }),
];
/** Alpine rose: a low, dark green cushion full of pink flowers. 0.75 m. */
const alpenrose = (): Part[] => [
  leaves([0, 0.24, 0], 0.72, 0.42, '#4b7040', 0), leaves([0.55, 0.18, 0.3], 0.45, 0.32, '#567c46', 0),
  ...round(9, (a, i) => { const r = 0.22 + (i % 3) * 0.2; return part(new THREE.OctahedronGeometry(0.13), i % 2 ? '#e0567f' : '#ef85a6', { at: [cos(a * 4) * r + 0.14, 0.68 - r * 0.5, sin(a * 4) * r + 0.08] }); }),
];

export const MOUNTAINS = {
  larch: { near: larch(), far: [cone(1.75, 4.6, 4, '#cfcfba', 5, { vary: 0.16 }), cone(1.1, 4.4, 7.2, '#ecece0', 5, { rot: [0, 0.6, 0], vary: 0.16 })] },
  dwarfPine: { near: dwarfPine(), far: [leaves([0, 0.8, 0], 1.65, 1.05, '#44704a', 0)] },
  alpenrose: { near: alpenrose() },
} satisfies Partial<Record<PlantKind, PlantModel>>;
