import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, part, tube, type Part } from '../geometry';
import { cos, farTrunk, round, sin, type PlantModel } from './parts';

/* The Marshes. */

/** An old willow: a thick, leaning, hollow trunk under a crown that hangs down in curtains. 10 m. */
const willow = (d = 1): Part[] => {
  const LEAF = ['#8fa65a', '#a2b566', '#7b9550'], n = d ? 11 : 9;
  return [
    tube([[-0.5, -1.5, 1.35], [-0.35, 0.4, 0.95], [0.15, 2.4, 0.78], [0.5, 4.4, 0.95]], '#6f6152', d ? 7 : 5), ...(d ? [part(new THREE.OctahedronGeometry(1, 0), '#2e2722', { scale: [0.32, 0.75, 0.16], at: [0.05, 1.7, 0.74], rot: [0, 0, -0.2] })] : []),
    ...(d ? round(4, (a) => tube([[0.5, 3.8, 0.5], [0.5 + cos(a + 0.5) * 1.6, 5.6, 0.3, sin(a + 0.5) * 1.6], [0.5 + cos(a + 0.5) * 2.4, 7.4, 0.1, sin(a + 0.5) * 2.4]], '#7d6d5b', 4)) : [tube([[0.5, 3.8, 0.7], [0.5, 7.4, 1.3]], '#6a5d4e', 5)]),
    leaves([0.5, 8.5, 0], 3.1, 1.6, LEAF[1], d), ...(d ? round(5, (a, i) => leaves([0.5 + cos(a) * 2.5, 7.3, sin(a) * 2.5], 1.7, 1.5, LEAF[i % 3], 0)) : []),
    ...round(n, (a, i) => { const r = 3 + (i % 3) * 0.5, long = 3.4 + ((i * 2) % 5) * 0.45; return part(new THREE.CylinderGeometry(d ? 1.1 : 1.3, 0.42, long, d ? 5 : 4), LEAF[(i * 2) % 3], { rot: [0, -a, 0], scale: [0.7, 1, 1], at: [0.5 + cos(a) * r, 7.6 - long / 2, sin(a) * r], jitter: 0.14, id: i, vary: 0.2 }); }),
  ];
};

/** Reeds that stand close together, 4 m across, as one plant: a whole bed of them would be too many. */
const reedBed = (): Part[] => Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.4, r = 2 * Math.sqrt((i + 0.5) / 26), h = 1.9 + ((i * 7) % 5) * 0.17, x = cos(a) * r, z = sin(a) * r, tilt = ((i % 3) - 1) * 0.1;
  const blade = part(new THREE.ConeGeometry(0.11, h, 3, 1, true), i % 3 ? '#ffffff' : '#dcd8c8', { at: [x, h * 0.46, z], rot: [tilt, i, -tilt * 1.4] });
  return i % 8 ? [blade] : [blade, part(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 3, 1, true), '#9a6446', { at: [x + 0.15, h, z + 0.1] })];
}).flat();

export const MARSHES = {
  willow: { near: willow(), mid: willow(0), far: [farTrunk(0.5, 0.9, 5, '#6f6152', [0, 2.2, 0]), part(new THREE.CylinderGeometry(3.7, 3, 4.6, 6, 1, true), '#829a53', { at: [0.5, 5.8, 0], vary: 0.24 }), part(new THREE.ConeGeometry(3.7, 2.2, 6, 1, true), '#a2b566', { at: [0.5, 9.1, 0], vary: 0.16 })] },
  reedBed: { near: reedBed() },
} satisfies Partial<Record<PlantKind, PlantModel>>;
