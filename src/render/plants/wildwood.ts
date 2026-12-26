import * as THREE from 'three';
import type { PlantKind } from '../../data/plants';
import { leaves, loft, part, tube, type Part } from '../geometry';
import { cos, farTree, round, sin, type PlantModel, type Tones } from './parts';

/* The Wild wood. Lower leaves are darker than upper ones, so that a crown looks deep from the air. */

const GREEN: Tones = ['#2f5a30', '#3c6d36', '#4f8440'], MOSSY: Tones = ['#34552b', '#48702f', '#628a3a'], COPPER: Tones = ['#4a2430', '#64303a', '#7d4044'], LIME: Tones = ['#4c7a33', '#639440', '#82ae4e'];

/* In the trees below, d = 0 gives the version for the middle distance. */

/** Beech: the roof of the forest. 19 m. */
const beech = (t: Tones, d = 1): Part[] => [
  tube([[0, -1.5, 1.3], [0, 1, 0.75], [0.15, 6, 0.6], [0.1, 13, 0.3]], '#8b8478', d ? 6 : 5),
  ...round(d ? 3 : 0, (a, i) => tube([[0.1, 5.4 + i * 0.8, 0.34], [cos(a + 0.8) * 3.4, 9.6 + i * 0.4, 0.12, sin(a + 0.8) * 3.4]], '#7d766b', 4)),
  ...round(4, (a, i) => leaves([cos(a) * 3.2, 9.9 + (i % 3) * 0.7, sin(a) * 3.2], 3.6, 2.5, t[0], d)),
  ...round(3, (a, i) => leaves([cos(a + 0.5) * 2.2, 13 + (i % 2) * 0.7, sin(a + 0.5) * 2.2], 3.2, 2.5, t[1], d)),
  leaves([0.2, 16.1, 0], 2.8, 2.5, t[2], d),
];
/** Lime: a tall, narrow crown with lighter leaves. 16 m. */
const lime = (t: Tones, d = 1): Part[] => [
  part(loft([[0, -1.5, 0.9], [0, 1, 0.5], [0.2, 7, 0.36], [0.1, 13, 0.1]], d ? 7 : 5), '#6f5a48'),
  ...round(4, (a, i) => leaves([cos(a) * 1.7, 6.6 + i * 0.5, sin(a) * 1.7], 2.3, 2.5, t[0], d)), ...round(3, (a, i) => leaves([cos(a + 1) * 1.1, 10.2 + i * 0.5, sin(a + 1) * 1.1], 2.1, 2.4, t[1], d)), leaves([0.1, 13.4, 0], 1.6, d ? 2.6 : 3.1, t[2], d),
];
/** Wild cherry in flower, at the edges of clearings. 10 m. */
const cherry = (): Part[] => [
  part(loft([[0, -1, 0.5], [0.1, 1.4, 0.32], [-0.2, 4, 0.24], [0.2, 7, 0.08]], 6), '#5d4540'),
  ...round(5, (a, i) => leaves([cos(a) * 2.1, 5.2 + (i % 2) * 0.9, sin(a) * 2.1], 1.8, 1.4, ['#f1dfe0', '#f7ecea', '#ead0d6'][i % 3])), leaves([0, 7.8, 0], 2, 1.7, '#fbf4f0'),
];
/** Old giant, alone above the roof, with roots like walls and two stems of ivy up its trunk. Plain balls below, finer ones on top. 33 m. */
const elder = (t: Tones, d = 1): Part[] => [
  tube([[0, -2, 3.4], [0, 1.5, 2.5], [0.3, 8, 1.9], [0, 23, 0.9]], '#6a5445', d ? 7 : 5),
  ...round(d ? 5 : 0, (a) => tube([[cos(a) * 5.6, -1.2, 0.6, sin(a) * 5.6], [cos(a) * 3.2, 1.1, 0.75, sin(a) * 3.2], [cos(a) * 1.4, 5.2, 0.5, sin(a) * 1.4]], '#5f4b3e', 3)),
  ...(d ? [0.9, 3.6] : []).map((turn, n) => tube([0, 1, 2, 3].map((i) => { const y = 1 + i * 3.4, a = turn + i * 0.75, r = 2.45 - y * 0.075; return [cos(a) * r + 0.25, y, [0.75, 0.95, 0.7, 0.15][i], sin(a) * r] as const; }), n ? '#3f6b34' : '#4f7b3a', 3)),
  ...round(d ? 6 : 0, (a, i) => tube([[0.2, 12 + i, 0.75], [cos(a) * 7, 17.6 + (i % 3) * 1.6, 0.28, sin(a) * 7]], '#6a5445', 3)),
  ...round(d ? 6 : 5, (a, i) => leaves([cos(a) * 7.2, 18.8 + (i % 3) * 1.6, sin(a) * 7.2], 4.9, 3.1, t[0], 0)),
  ...round(d ? 5 : 4, (a, i) => leaves([cos(a + 0.4) * 4.6, 24 + (i % 2) * 1.2, sin(a + 0.4) * 4.6], 4.6, 3.3, t[1], 0)),
  leaves([0, 29, 0], 4.2, d ? 3.6 : 4.1, t[2], d),
];
/** A fallen trunk with moss on top and its roots in the air. Lies along x. */
const fallen = (): Part[] => [
  part(loft([[-4.6, 0.7, 0.85], [-1, 0.6, 0.7], [3, 0.5, 0.55], [5.6, 0.45, 0.4]], 8), '#6b5747'), part(loft([[5.55, 0.45, 0.34], [5.68, 0.45, 0.32]], 8), '#c9a77c'),
  tube([[-4.2, 1.12, 0.55], [-1, 1.0, 0.5], [2.2, 0.82, 0.38], [3.6, 0.7, 0.2]], '#6f9440', 7), ...round(9, (a, i) => tube([[-4.4, 0.8 + cos(a) * 0.4, 0.3, sin(a) * 0.4], [-4.9 - (i % 2) * 0.4, 0.9 + cos(a) * (1.6 + (i % 3) * 0.4), 0.05, sin(a) * 1.8]], '#574437', 4)),
  tube([[1, 0.8, 0.2, 0.2], [1.6, 2, 0.13, 0.7], [1.5, 2.8, 0.03, 0.8]], '#6b5747', 5), tube([[3, 0.6, 0.16, -0.2], [3.8, 1.5, 0.05, -0.9]], '#6b5747', 5),
];
const fern = (): Part[] => Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.4, tilt = 0.75 + (i % 3) * 0.22, r = 0.62;
  return part(new THREE.ConeGeometry(0.19, 1.45, 4), i % 2 ? '#4f8a3d' : '#61993f', { scale: [1, 1, 0.2], rot: [tilt, a, 0], at: [sin(a) * sin(tilt) * r, cos(tilt) * r, cos(a) * sin(tilt) * r] });
});
const foxglove = (): Part[] => [
  part(new THREE.ConeGeometry(0.05, 1.7, 4), '#5f8a45', { at: [0, 0.85, 0] }),
  ...Array.from({ length: 10 }, (_, i) => part(new THREE.ConeGeometry(0.13 - i * 0.007, 0.26, 5), i % 3 ? '#c062a8' : '#d98bc4', { rot: [-0.5, i * 2.1, 0], at: [sin(i * 2.1) * 0.11, 0.7 + i * 0.1, cos(i * 2.1) * 0.11] })),
];
/** A floating leaf, now and then with a flower. */
const lily = (): Part[] => [
  ...[[0, 0, 0.42], [0.85, 0.25, 0.34], [0.2, -0.8, 0.3]].map(([x, z, r]) => part(new THREE.CylinderGeometry(r, r, 0.04, 7), '#61994a', { at: [x, 0, z] })), part(new THREE.ConeGeometry(0.2, 0.2, 6).rotateX(Math.PI), '#f8e6ee', { at: [0.85, 0.12, 0.25] }),
];

export const WILDWOOD = {
  beech: { near: beech(GREEN), mid: beech(GREEN, 0), far: farTree(GREEN, 0.9, '#8b8478', [10.6, 6.6, 3.4], [14.8, 4.6, 3.7]) },
  copper: { near: beech(COPPER), mid: beech(COPPER, 0), far: farTree(COPPER, 0.9, '#8b8478', [10.6, 6.6, 3.4], [14.8, 4.6, 3.7]) },
  lime: { near: lime(LIME), mid: lime(LIME, 0), far: farTree(LIME, 0.6, '#6f5a48', [7.6, 3.9, 3.4], [12.2, 2.9, 3.7]) },
  cherry: { near: cherry(), far: farTree(['#ead0d6', '', '#fbf4f0'], 0.4, '#5d4540', [5.6, 3.8, 1.7], [7.8, 2.2, 1.7]) },
  elder: { near: elder(MOSSY), mid: elder(MOSSY, 0), far: farTree(MOSSY, 3, '#6a5445', [20, 12, 4.8], [27.6, 6.6, 5.2]) },
  fallen: { near: fallen(), far: [part(new THREE.CylinderGeometry(0.4, 0.85, 10, 4, 1).rotateZ(-Math.PI / 2), '#66693f', { at: [0.5, 0.6, 0] })] },
  fern: { near: fern() },
  foxglove: { near: foxglove() },
  lily: { near: lily() },
} satisfies Partial<Record<PlantKind, PlantModel>>;
