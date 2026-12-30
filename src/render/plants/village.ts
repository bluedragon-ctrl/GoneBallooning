import * as THREE from 'three';
import { part, tube, type Part } from '../geometry';
import { ball, cone, cos, farTrunk, round, sin, type PlantModel } from './parts';

/** Fruit trees and crops of the villages (looks approved by the user). */

/** About 6.5 m high, with a low, round crown. d = 0 gives the plainer one for the middle distance. */
function fruitTree(fruit: string, crown: readonly [string, string, string], d = 1): Part[] {
  const crowns = [[2.15, d, 0, 4.4, 0, 0, 0.9], [1.45, d, 1.25, 3.6, 0.6, 1, 0.85], [1.4, 0, -1.2, 3.7, -0.7, 2, 0.85], [1.2, 0, -0.5, 3.4, 1.35, 1, 0.8]] as const;
  /** Where a line from the middle of the crown leaves the leaves. */
  const surface = (x: number, y: number, z: number) => Math.max(...crowns.map(([r, detail, cx, cy, cz, , flat]) => {
    const R = r * (detail ? 0.97 : 0.86), px = -cx / R, py = (4 - cy) / R / flat, pz = -cz / R, dx = x / R, dy = y / R / flat, dz = z / R;
    const a = dx * dx + dy * dy + dz * dz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - 1, q = b * b - a * c;
    return q < 0 ? 0 : (Math.sqrt(q) - b) / a;
  }));
  return [
    tube([[0, -1, 0.34], [0.1, 1.3, 0.24], [-0.05, 2.7, 0.2]], '#7d6553', d ? 6 : 4), ...(d ? [tube([[0, 1.7, 0.14, 0], [1.2, 3.2, 0.08, 0.5]], '#735c4b', 4), tube([[0, 1.9, 0.14, 0], [-1, 3.3, 0.08, -0.6]], '#735c4b', 4)] : []),
    ...crowns.map(([r, detail, x, y, z, tone, flat]) => ball(r, detail, [x, y, z], crown[tone], [1, flat, 1])),
    ...Array.from({ length: d ? 18 : 0 }, (_, i) => {
      const a = i * 2.4, up = -0.35 + 1.15 * ((i * 0.37) % 1), flat = Math.sqrt(1 - up * up), t = surface(cos(a) * flat, up, sin(a) * flat);
      return part(new THREE.OctahedronGeometry(0.21, 0), fruit, { at: [cos(a) * flat * t, 4 + up * t, sin(a) * flat * t], vary: 0.16 });
    }),
  ];
}
/** From afar: one ball of leaves on a trunk. */
const farFruit = (c: readonly [string, string, string]): Part[] => [farTrunk(0.2, 0.3, 2.7, '#7d6553', [0, 1.3, 0]), ball(2.35, 0, [0, 4.1, 0], c[0], [1, 0.9, 1])];
const APPLE = ['#d3402f', ['#7fa045', '#6d9140', '#8caa4e']] as const, PLUM = ['#7a4f9c', ['#6c8f4c', '#5f8245', '#7a9b55']] as const;

/** A tuft of ripe wheat with heavy ears. */
const wheat = (): Part[] => Array.from({ length: 5 }, (_, i) => {
  const a = i * 2.51, r = i ? 0.42 : 0, lean = 0.12;
  return [cone(0.09, 1.0, 0.45, '#cfa948', 3, { at: [cos(a) * r, 0.45, sin(a) * r], rot: [0, a, -cos(a) * lean] }), part(new THREE.OctahedronGeometry(0.1, 0), '#e8c560', { at: [cos(a) * r * 1.2, 1.05, sin(a) * r * 1.2], scale: [1, 2.4, 1] })];
}).flat();
const cabbage = (): Part[] => [ball(0.42, 0, [0, 0.28, 0], '#9cc07a', [1, 0.85, 1]), ...round(4, (a) => part(new THREE.ConeGeometry(0.34, 0.5, 3), '#7fa866', { at: [cos(a) * 0.42, 0.18, sin(a) * 0.42], rot: [sin(a) * 0.9, 0, -cos(a) * 0.9], scale: [1, 1, 1] }))];
/** A sheaf on a mown field. */
const sheaf = (): Part[] => [part(new THREE.CylinderGeometry(0.24, 0.55, 1.25, 6), '#d9b04e', { at: [0, 0.125, 0] }), part(new THREE.CylinderGeometry(0.55, 0.24, 0.75, 6), '#e6c266', { at: [0, 1.125, 0] })];
/** Wheat farther away: three stalks. */
const plainWheat = (): Part[] => round(3, (a) => part(new THREE.ConeGeometry(0.17, 1.35, 3, 1, true), '#d8b352', { at: [cos(a) * 0.35, 0.62, sin(a) * 0.35] }));

export const VILLAGE: Record<'apple' | 'plum' | 'wheat' | 'cabbage' | 'sheaf', PlantModel> = {
  apple: { near: fruitTree(...APPLE), mid: fruitTree(...APPLE, 0), far: farFruit(APPLE[1]) },
  plum: { near: fruitTree(...PLUM), mid: fruitTree(...PLUM, 0), far: farFruit(PLUM[1]) },
  wheat: { near: wheat(), mid: plainWheat() },
  cabbage: { near: cabbage(), mid: [ball(0.62, 0, [0, 0.25, 0], '#8bb572', [1, 0.6, 1])] },
  sheaf: { near: sheaf() },
};
