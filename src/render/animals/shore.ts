import * as THREE from 'three';
import type { Palette } from '../../data/coats';
import { FISH_LOOKS } from '../../data/fishLooks';
import { moved, part, type Part } from '../geometry';
import { fish } from './fish';
import { ball, both, EYE, fin, tube } from './parts';

/** Furred animals of lakes and rivers. They face +x, in metres. */

const tilted = (parts: Part[], a: number) => {
  for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) [pos[i], pos[i + 1]] = [pos[i] * Math.cos(a) - pos[i + 1] * Math.sin(a), pos[i] * Math.sin(a) + pos[i + 1] * Math.cos(a)];
  return parts;
};
const scaled = (parts: Part[], s: number) => {
  for (const { pos } of parts) for (let i = 0; i < pos.length; i++) pos[i] *= s;
  return parts;
};

/** Otter, 2 m long with its tail. It runs, sits up, or floats on its back with a fish on its belly. */
export function otter({ coat, belly, dark, nose }: Palette<'otter'>, pose: 'run' | 'up' | 'float'): Part[] {
  const face = (x: number, y: number) => [ball(0.16, coat, [x, y, 0], [1.15, 0.9, 1.05], 1), ball(0.105, belly, [x + 0.12, y - 0.05, 0], [1, 0.8, 1.15], 1), ball(0.035, nose, [x + 0.22, y - 0.01, 0]), ...both((s) => [ball(0.024, EYE, [x + 0.12, y + 0.07, s * 0.09]), ball(0.04, dark, [x - 0.04, y + 0.12, s * 0.13])])];
  if (pose === 'up') return [
    tube([[-0.14, 0.16, 0.2], [-0.06, 0.45, 0.215], [0, 0.85, 0.16], [0.04, 1.1, 0.12]], coat, 7), tube([[0.04, 0.2, 0.14], [0.07, 0.5, 0.155], [0.07, 0.95, 0.11]], belly, 6), tube([[-0.18, 0.12, 0.11], [-0.5, 0.06, 0.08], [-1.0, 0.05, 0.02]], coat, 5), ...face(0.07, 1.2),
    ...both((s) => [tube([[0.06, 0.82, 0.06, s * 0.13], [0.22, 0.66, 0.05, s * 0.12], [0.3, 0.7, 0.035, s * 0.06]], dark, 4), tube([[-0.05, 0.12, 0.09, s * 0.14], [0.2, 0.05, 0.05, s * 0.16]], dark, 4)])];
  if (pose === 'float') return [ // on its back, with a fish on its belly
    tube([[-0.75, 0, 0.09], [-0.4, 0.02, 0.19], [0.1, 0.03, 0.21], [0.45, 0.07, 0.14]], coat, 7), tube([[-0.5, 0.1, 0.1], [0, 0.13, 0.15], [0.42, 0.14, 0.09]], belly, 6), tube([[-0.7, 0, 0.09], [-1.4, -0.02, 0.02]], coat, 5), ...moved(tilted(face(0, 0), 0.75), 0.56, 0.18, 0),
    ...both((s) => [tube([[0.28, 0.12, 0.05, s * 0.17], [0.18, 0.3, 0.04, s * 0.08]], dark, 4), ball(0.07, dark, [-0.7, 0.12, s * 0.14], [1, 1.3, 0.7])]), ...moved(scaled(fish(FISH_LOOKS.roach, 4, true), 0.55), 0.14, 0.34, 0)];
  return [
    tube([[-0.62, 0.36, 0.1], [-0.38, 0.46, 0.18], [0, 0.42, 0.17], [0.34, 0.36, 0.16], [0.6, 0.5, 0.115]], coat, 7), tube([[-0.3, 0.33, 0.1], [0.3, 0.27, 0.12], [0.6, 0.42, 0.08]], belly, 5), tube([[-0.58, 0.38, 0.1], [-0.95, 0.24, 0.065], [-1.35, 0.2, 0.018]], coat, 5), ...face(0.72, 0.58),
    ...both((s) => [tube([[-0.42, 0.38, 0.1, s * 0.13], [-0.52, 0.03, 0.05, s * 0.15]], dark, 4), tube([[0.36, 0.32, 0.08, s * 0.12], [0.44, 0.03, 0.045, s * 0.14]], dark, 4)])];
}
/** Beaver, 1.8 m long. */
export function beaver({ coat, dark, muzzle, teeth }: Palette<'beaver'>): Part[] {
  return [
    tube([[-0.62, 0.3, 0.13], [-0.35, 0.42, 0.34], [0.05, 0.42, 0.33], [0.4, 0.42, 0.21]], coat, 8), ball(0.22, coat, [0.52, 0.5, 0], [1.2, 0.95, 1], 1), ball(0.13, muzzle, [0.72, 0.44, 0], [0.9, 0.85, 1.1], 1), ball(0.045, dark, [0.84, 0.48, 0]), part(new THREE.BoxGeometry(0.03, 0.09, 0.08), teeth, { at: [0.8, 0.34, 0] }),
    part(new THREE.CylinderGeometry(0.25, 0.2, 0.06, 7), dark, { scale: [1.8, 1, 0.85], at: [-0.98, 0.14, 0], rot: [0, 0, 0.12] }),
    ...both((s) => [ball(0.026, EYE, [0.66, 0.58, s * 0.14]), ball(0.05, dark, [0.42, 0.68, s * 0.15]), ball(0.13, dark, [-0.3, 0.08, s * 0.24], [1.6, 0.6, 1]), ball(0.08, dark, [0.32, 0.08, s * 0.16], [1.4, 0.7, 1])])];
}
/** Seal, 2.8 m long. A pup has no spots. */
export function seal({ coat, dark, belly, nose }: Palette<'seal'>, pup: boolean): Part[] {
  return [
    tube([[-1.15, 0.2, 0.08], [-0.75, 0.26, 0.24], [-0.1, 0.36, 0.38], [0.45, 0.45, 0.33], [0.78, 0.7, 0.2], [0.95, 0.85, 0.17]], coat, 8), tube([[-0.8, 0.14, 0.14], [0, 0.2, 0.28], [0.55, 0.35, 0.25]], belly, 7), ball(0.21, coat, [1.0, 0.92, 0], [1.1, 0.95, 1], 1), ball(0.13, belly, [1.16, 0.86, 0], [0.9, 0.8, 1.2], 1), ball(0.04, nose, [1.27, 0.91, 0]),
    ...both((s) => [ball(0.045, EYE, [1.13, 1.0, s * 0.12]), fin([[0.42, 0.32, s * 0.28], [0.3, 0.04, s * 0.72], [0.05, 0.04, s * 0.66], [0.15, 0.3, s * 0.3]], dark), fin([[-1.05, 0.22, 0], [-1.55, 0.3, s * 0.3], [-1.6, 0.18, s * 0.08]], dark), ...(pup ? [] : [[-0.5, 0.42, 0.18], [-0.1, 0.62, 0.2], [0.2, 0.7, 0.16], [0.35, 0.55, 0.28], [-0.3, 0.5, 0.24]].map(([x, y, z], i) => ball(0.055 + (i % 2) * 0.02, dark, [x, y, s * z])))]),
  ];
}
/** Lodge of beavers: a heap of branches, 6.8 m wide. The water stands at y = 0.2. */
export function lodge(): Part[] {
  const q = [part(new THREE.IcosahedronGeometry(1, 1), '#6b5239', { scale: [3.4, 2.1, 3], jitter: 0.12, vary: 0.3 })];
  for (let i = 0; i < 74; i++) { const a = i * 2.4, k = Math.sqrt((i + 1) / 74), x = Math.cos(a) * 3.3 * k, z = Math.sin(a) * 2.9 * k, y = 2.15 * Math.sqrt(Math.max(0, 1 - k * k)) + 0.05, b = a + 1.2 + (i % 5) * 0.4, l = 0.7 + (i % 4) * 0.3; q.push(tube([[x - Math.cos(b) * l, y - 0.12, 0.075, z - Math.sin(b) * l], [x + Math.cos(b) * l, y + 0.16, 0.045, z + Math.sin(b) * l]], ['#a78a63', '#8a6c4a', '#c9ae83', '#77593d'][i % 4], 4)); }
  return q;
}
