import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { loft, part } from '../geometry';
import type { PlantModel } from './parts';

/* The Snowfield. */

/** Cracks in the ice as lines of [x, z, half width]: a long one with two branches. */
const CRACKS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-8, 0.8, 0.02], [-5.2, -0.5, 0.11], [-2.4, 0.3, 0.15], [0.4, -0.4, 0.17], [3.4, 0.5, 0.13], [7.4, -0.6, 0.02]], [[0.4, -0.4, 0.13], [1.6, 2, 0.09], [1.3, 4.4, 0.02]], [[-2.4, 0.3, 0.12], [-3.4, -2.1, 0.08], [-3, -4, 0.02]],
];

export const SNOWLAND = {
  iceBlock: {
    near: [
      part(new THREE.IcosahedronGeometry(1, 1), '#a9cfe2', { scale: [1.15, 1.45, 0.95], jitter: 0.16, id: 3, vary: 0.2, rot: [0, 0, 0.12] }), part(new THREE.IcosahedronGeometry(0.62, 0), '#bfdeeb', { at: [0.95, 0.1, 0.5], scale: [1, 1.2, 1], vary: 0.2 }),
      part(new THREE.IcosahedronGeometry(0.6, 0), '#f4f6f6', { at: [-0.12, 1.2, 0], scale: [1.25, 0.45, 1.05] }),
    ],
    far: [part(new THREE.IcosahedronGeometry(1.1, 0), '#b9d9e7', { scale: [1.2, 1.3, 1], vary: 0.2 })],
  },
  crack: { near: CRACKS.map((path) => part(loft(path.map(([x, z, r]) => [x, 0, r, z]), 4), '#eaf4f8', { scale: [1, 0.05, 1], vary: 0.04 })) },
} satisfies Partial<Record<PlantKind, PlantModel>>;
