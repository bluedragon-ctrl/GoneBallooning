import * as THREE from 'three';
import type { PlantKind } from '../data/biomes';
import { TAU } from '../sim/math';
import { leaves, loft, merge, moved, part, type Part, type Ring, type Triple } from './geometry';
import { unseen } from './unseen';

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

/* The Wild wood. Lower leaves are darker than upper ones, so that a crown looks deep from the air. */

type Tones = readonly [low: string, mid: string, top: string];
const GREEN: Tones = ['#2f5a30', '#3c6d36', '#4f8440'], MOSSY: Tones = ['#34552b', '#48702f', '#628a3a'], COPPER: Tones = ['#4a2430', '#64303a', '#7d4044'], LIME: Tones = ['#4c7a33', '#639440', '#82ae4e'];
const round = <T>(n: number, make: (a: number, i: number) => T) => Array.from({ length: n }, (_, i) => make((i / n) * TAU, i));
const cos = Math.cos, sin = Math.sin;
const tube = (path: readonly Ring[], c: string, sides = 6) => part(loft(path, sides), c);
/** From afar: a trunk of three sides and two tiers of leaves. Tens of thousands of these are drawn at once. */
const farTree = (t: Tones, trunk: number, foot: string, low: readonly [y: number, wide: number, tall: number], up: readonly [y: number, wide: number, tall: number]) =>
  [part(new THREE.CylinderGeometry(trunk * 0.7, trunk, low[0], 3, 1, true), foot, { at: [0, low[0] / 2, 0] }), leaves([0, low[0], 0], low[1], low[2], t[0], 0), leaves([0, up[0], 0], up[1], up[2], t[2], 0)];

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

/* The Pine forest: cool and pointed, with bare red trunks above it. */

const tier = (r: number, h: number, y: number, c: string, i: number, n = 8) => part(new THREE.ConeGeometry(r, h, n), c, { at: [0, y + h / 2, 0], rot: [0, i * 0.9, 0], jitter: 0.12, id: i, vary: 0.16 });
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
  part(new THREE.IcosahedronGeometry(1, 1), '#8a8886', { scale: [1.25, 0.92, 1], jitter: 0.2, id: 5, vary: 0.16 }), part(new THREE.IcosahedronGeometry(0.5, 0), '#7b7a79', { at: [1.25, -0.1, 0.4], jitter: 0.05 }),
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
const slab = (at: Triple, wide: number, tall: number, deep: number, c: string, turn: number, id: number): Part => part(new THREE.IcosahedronGeometry(1, 1), c, { at, scale: [wide, tall, deep], rot: [0, turn, 0.04 * (id % 3)], jitter: 0.12, id, vary: 0.14 });
/** Flat stains that lie on the stone. */
const lichen = (at: Triple, r: number, i: number): Part => part(new THREE.IcosahedronGeometry(1, 0), LICHEN[i % 3], { at, scale: [r, r * 0.3, r * 0.8], rot: [0, i, 0], vary: 0.12 });
/** Granite, rounded by the weather: one, or several on top of each other. */
const granite = (stack = false): Part[] => stack ? [
  slab([0, 0.5, 0], 1.8, 1, 1.6, GRANITE[1], 0.2, 1), slab([0.2, 1.75, 0.05], 1.55, 0.72, 1.35, GRANITE[0], 0.9, 2), slab([-0.12, 2.7, 0], 1.3, 0.62, 1.15, GRANITE[2], 0.3, 3),
  lichen([-0.2, 3.22, 0.15], 0.55, 0), lichen([1.1, 2.2, 0.6], 0.42, 1), lichen([-1.2, 1.15, 0.7], 0.45, 2), lichen([0.9, 1.15, 1.1], 0.4, 0),
] : [slab([0, 0.35, 0], 1.3, 0.92, 1.05, GRANITE[0], 0.3, 5), slab([1, 0.05, 0.5], 0.6, 0.45, 0.5, GRANITE[1], 1, 6), lichen([-0.15, 1.15, 0.2], 0.55, 0), lichen([0.75, 0.85, 0.5], 0.33, 2)];

/** Rowan: a small, light tree with clusters of red berries. 7.5 m. */
const rowan = (d = 1): Part[] => [
  tube([[0, -0.8, 0.32], [0.1, 1.6, 0.2], [-0.1, 3.4, 0.15], [0.15, 5.6, 0.05]], '#8c8078', 5), tube([[0, 2.2, 0.1], [1.4, 4.4, 0.03, 0.7]], '#8c8078', 3), tube([[0, 2.6, 0.1], [-1, 3.8, 0.04, -0.5]], '#8c8078', 3),
  ...([[1.1, 4.3, 0.6, 1.35, 1.1, '#5f8a3d'], [-1, 4.3, -0.4, 1.35, 1.15, '#688f42'], [0.1, 4.6, -1.1, 1.2, 1, '#5f8a3d'], [-0.2, 4.4, 1.1, 1.25, 1, '#6d9645'], [0.1, 6, 0, 1.45, 1.35, '#7fa64e']] as const).map(([x, y, z, wide, tall, c]) => leaves([x, y, z], wide, tall, c, d)),
  ...round(d ? 16 : 8, (a, i) => { const y = 3.7 + (i % 5) * 0.68, r = [2.0, 2.25, 1.75, 1.45, 1.2][i % 5]; return part(new THREE.OctahedronGeometry(d ? 0.31 : 0.36), i % 3 ? '#d8402c' : '#ea6234', { at: [cos(a * 7) * r, y, sin(a * 7) * r], scale: [1.15, 0.8, 1.15] }); }),
];

/*
 * near is drawn up to 230 m away, mid up to 400 m, far beyond. Plants are most of what is drawn, and near ones are drawn again
 * for each shadow zone, so facets count here. Facets inside other parts are left out by unseen(), which needs closed parts.
 * Without mid, near is used. The skill create-plant-or-animal says how many facets each may have.
 */
/* The Dry steppe: few plants, in patches far apart. */

/** A fountain of thin stems with soft, silvery plumes that all lean a little downwind. */
const featherGrass = (): Part[] => [
  ...Array.from({ length: 3 }, (_, i) => part(new THREE.ConeGeometry(0.09, 0.62, 3), i % 2 ? '#b5ab6c' : '#a39c5e', { at: [Math.cos(i * 2.1) * 0.15, 0.27, Math.sin(i * 2.1) * 0.15], rot: [Math.sin(i * 2.1) * 0.3, 0, -Math.cos(i * 2.1) * 0.3] })),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = i * 1.571 + 0.4, x = Math.cos(a), z = Math.sin(a), h = 0.95 + (i % 3) * 0.16, out = (r: number) => 0.1 + x * r + r * 0.55;
    return part(loft([[out(0.05), 0.25, 0.015, z * 0.05], [out(0.16), h * 0.72, 0.085, z * 0.17], [out(0.34), h, 0.075, z * 0.36], [out(0.56), h * 1.02, 0.008, z * 0.58]], 3), i % 2 ? '#f3ecd6' : '#e6dcbb');
  }),
];

/** A low, grey-green cushion with a few spikes. */
const wormwood = (): Part[] => [
  leaves([0, 0.2, 0], 0.5, 0.36, '#8f9c80', 0), leaves([0.42, 0.14, 0.22], 0.34, 0.27, '#a3ad90', 0), leaves([-0.3, 0.12, -0.3], 0.32, 0.25, '#7f8d74', 0),
  ...Array.from({ length: 5 }, (_, i) => part(new THREE.ConeGeometry(0.05, 0.5, 3), '#b9bf9c', { at: [Math.cos(i * 2.4) * 0.26, 0.6, Math.sin(i * 2.4) * 0.26], rot: [Math.sin(i * 2.4) * 0.3, 0, -Math.cos(i * 2.4) * 0.3] })),
];

/** Saxaul: a wide bush of crooked, pale stems that end in brooms of thin grey-green twigs. */
const saxaul = (): Part[] => Array.from({ length: 6 }, (_, i) => {
  const a = i * 1.047 + (i % 2) * 0.3, c = Math.cos(a), s = Math.sin(a), k = [1, 0.75, 0.9, 0.7, 1.05, 0.8][i], ring = (r: number, y: number, b: number, w: number) => [c * r - s * b, y * k, w, s * r + c * b] as const;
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

/** Cracks in the ice as lines of [x, z, half width]: a long one with two branches. */
const CRACKS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-8, 0.8, 0.02], [-5.2, -0.5, 0.11], [-2.4, 0.3, 0.15], [0.4, -0.4, 0.17], [3.4, 0.5, 0.13], [7.4, -0.6, 0.02]], [[0.4, -0.4, 0.13], [1.6, 2, 0.09], [1.3, 4.4, 0.02]], [[-2.4, 0.3, 0.12], [-3.4, -2.1, 0.08], [-3, -4, 0.02]],
];

/* The Mountains. */

/** A slim, airy larch. Its needles are pale, for the tints that make it green or golden. 9.6 m. */
const larch = (): Part[] => [
  part(loft([[0, -1, 0.3], [0.05, 4.5, 0.17], [0, 9.2, 0.04]], 5), '#8f7f78'),
  ...([[1.85, 1.9, 2.5], [1.62, 1.9, 3.9], [1.35, 1.9, 5.3], [1.05, 1.8, 6.7], [0.68, 1.8, 8.2]] as const).map(([r, h, y], i) => part(new THREE.ConeGeometry(r, h, 7), ['#c9c9b4', '#d9d9c6', '#e6e6d4', '#f0f0e0', '#fbfbf0'][i], { at: [0, y + 0.5, 0], rot: [0.05 * (i % 2 ? 1 : -1), i * 0.8, 0], jitter: 0.16, id: i, vary: 0.2 })),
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

const MODELS: Record<PlantKind, { near: Part[]; mid?: Part[]; far?: Part[] }> = {
  pine: { near: pine('#3f7350', '#4a8156', '#58915b'), far: farPine('#3f7350', '#548c59') },
  snowpine: { near: pine('#6f9a92', '#b9d0d2', '#f2f6f7'), far: farPine('#8fb0ac', '#eaf1f3') },
  beech: { near: beech(GREEN), mid: beech(GREEN, 0), far: farTree(GREEN, 0.9, '#8b8478', [10.6, 6.6, 3.4], [14.8, 4.6, 3.7]) },
  copper: { near: beech(COPPER), mid: beech(COPPER, 0), far: farTree(COPPER, 0.9, '#8b8478', [10.6, 6.6, 3.4], [14.8, 4.6, 3.7]) },
  lime: { near: lime(LIME), mid: lime(LIME, 0), far: farTree(LIME, 0.6, '#6f5a48', [7.6, 3.9, 3.4], [12.2, 2.9, 3.7]) },
  cherry: { near: cherry(), far: farTree(['#ead0d6', '', '#fbf4f0'], 0.4, '#5d4540', [5.6, 3.8, 1.7], [7.8, 2.2, 1.7]) },
  elder: { near: elder(MOSSY), mid: elder(MOSSY, 0), far: farTree(MOSSY, 3, '#6a5445', [20, 12, 4.8], [27.6, 6.6, 5.2]) },
  fallen: { near: fallen(), far: [part(new THREE.CylinderGeometry(0.4, 0.85, 10, 4, 1).rotateZ(-Math.PI / 2), '#66693f', { at: [0.5, 0.6, 0] })] },
  spruce: { near: spruce(), far: [part(new THREE.ConeGeometry(1.85, 7.2, 5), '#2b5547', { at: [0, 4.4, 0], vary: 0.16 }), part(new THREE.ConeGeometry(1.1, 6.6, 5), '#3d7056', { at: [0, 9.2, 0], rot: [0, 0.6, 0], vary: 0.16 })] },
  scots: {
    near: scots(), mid: scots(0),
    far: [part(new THREE.CylinderGeometry(0.22, 0.5, 12, 3, 1, true), '#9a5a3c', { at: [0.2, 5.5, 0] }), leaves([0.1, 11, 0], 4.4, 1.3, '#4b7749', 0), leaves([0.6, 13.5, 0], 2.7, 1.4, '#5f8b55', 0)],
  },
  willow: { near: willow(), mid: willow(0), far: [part(new THREE.CylinderGeometry(0.5, 0.9, 5, 3, 1, true), '#6f6152', { at: [0, 2.2, 0] }), part(new THREE.CylinderGeometry(3.7, 3, 4.6, 6, 1, true), '#829a53', { at: [0.5, 5.8, 0], vary: 0.24 }), part(new THREE.ConeGeometry(3.7, 2.2, 6, 1, true), '#a2b566', { at: [0.5, 9.1, 0], vary: 0.16 })] },
  reedBed: { near: reedBed() },
  bogpine: { near: bogpine(), far: [part(new THREE.CylinderGeometry(0.08, 0.18, 3.6, 3, 1, true), '#8f6248', { at: [0.3, 1.7, 0] }), leaves([0.4, 3.5, 0], 1.1, 0.8, '#66894f', 0)] },
  boulder: { near: boulder(), far: [part(new THREE.IcosahedronGeometry(1.08, 0), '#788553', { scale: [1.25, 0.95, 1], vary: 0.2 })] },
  heather: { near: heather(BLOOMING) }, oldHeather: { near: heather(OLD) },
  gorse: { near: gorse(), far: [leaves([0, 0.8, 0.1], 1.55, 1.25, '#5f6d38', 0), leaves([0.1, 1.5, 0], 0.95, 0.75, '#b39f38', 0)] },
  windPine: {
    near: windPine(),
    far: moved([part(loft([[-1.6, -1, 0.5], [-0.9, 2.6, 0.32], [0.9, 5.6, 0.2]], 3), '#8a5b46'), ...([[-0.5, 4, 0.1, 3.9, 1.2, '#3d6446'], [0.7, 6.3, 0, 4.2, 1.35, '#4f7a50']] as const).map(([x, y, z, long, r, c]) => part(loft([[x - 0.25, y - 0.1, r * 0.4, z], [x + long * 0.25, y + 0.1, r, z], [x + long, y + 0.5, 0.05, z]], 4), c, { vary: 0.2 }))], 1.1, 0, 0),
  },
  rowan: { near: rowan(), mid: rowan(0), far: [part(new THREE.CylinderGeometry(0.13, 0.24, 4, 3, 1, true), '#8c8078', { at: [0, 1.8, 0] }), leaves([0, 4.5, 0], 2.5, 1.5, '#75803c', 0), leaves([0.1, 6.1, 0], 1.6, 1.45, '#829a48', 0)] },
  granite: { near: granite(), far: [part(new THREE.IcosahedronGeometry(1, 0), '#a2a19a', { scale: [1.4, 1.2, 1.15], at: [0, 0.1, 0], vary: 0.16 })] },
  graniteStack: { near: granite(true), far: [part(new THREE.IcosahedronGeometry(1, 0), '#959494', { scale: [1.8, 1.5, 1.6], at: [0, 0.3, 0], vary: 0.16 }), part(new THREE.IcosahedronGeometry(1, 0), '#a5a39d', { scale: [1.4, 1.1, 1.25], at: [0, 2.35, 0], vary: 0.16 })] },
  blueberry: { near: blueberry() }, cotton: { near: cotton() },
  fern: { near: fern() }, foxglove: { near: foxglove() }, lily: { near: lily() },
  leafy: {
    near: [post(0.16, 0.28, 2.6, '#8a6a58', [0, 1.3, 0]), ball(1.75, 1, [0, 3.9, 0], '#ffffff', [1, 1.12, 1]), ball(1.05, 0, [1.05, 3.1, 0.45], '#f0eadf'), ball(0.9, 0, [-0.95, 3.3, -0.5], '#e6dfd2')],
    far: [ball(1.95, 0, [0, 3.6, 0], '#f7f3ea', [1, 1.15, 1])],
  },
  oak: {
    near: [
      tube([[0, -2, 2.2], [0, 1.5, 1.5], [0.2, 4, 1.2], [0.4, 6.4, 1]], '#7a5a46', 7),
      ...OAK.map((a, i) => tube([[0.4, 4.8 + (i % 2), 0.65], [0.4 + cos(a) * 4.6, 9.5 + (i % 3), 0.3, sin(a) * 4.6]], '#75553f', 4)),
      part(new THREE.IcosahedronGeometry(1, 1), '#5f8f3f', { jitter: 0.06, vary: 0.17, scale: [5.7, 4, 5.7], at: [0.4, 13, 0] }),
      ...OAK.map((a, i) => part(new THREE.IcosahedronGeometry(1, 1), ['#6b9a45', '#578639', '#73a34c'][i % 3], { jitter: 0.07, id: i, vary: 0.17, scale: [3.7, 2.7, 3.7], at: [0.4 + cos(a) * 5.2, 10.4 + (i % 3) * 0.7, sin(a) * 5.2] })),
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
  featherGrass: { near: featherGrass() }, wormwood: { near: wormwood() },
  saxaul: { near: saxaul(), far: [part(new THREE.CylinderGeometry(0.9, 0.3, 1.6, 4, 1, true), '#a39179', { at: [0, 0.6, 0] }), leaves([0, 2, 0], 1.95, 1.1, '#8c9871', 0)] },
  elm: { near: elm(), far: [post(0.4, 0.7, 4, '#6f5b4b', [0.1, 1.6, 0]), leaves([0.6, 5, 0], 4, 2, '#5d7040', 0), leaves([0.9, 8, 0], 2.7, 2.7, '#778b4c', 0)] },
  slab: { near: flatStones(), far: [part(new THREE.CylinderGeometry(1.2, 1.7, 1, 6), '#b09b84', { scale: [1.25, 1, 1], at: [0.1, 0.4, 0], vary: 0.16 })] },
  iceBlock: {
    near: [
      part(new THREE.IcosahedronGeometry(1, 1), '#a9cfe2', { scale: [1.15, 1.45, 0.95], jitter: 0.16, id: 3, vary: 0.2, rot: [0, 0, 0.12] }), part(new THREE.IcosahedronGeometry(0.62, 0), '#bfdeeb', { at: [0.95, 0.1, 0.5], scale: [1, 1.2, 1], vary: 0.2 }),
      part(new THREE.IcosahedronGeometry(0.6, 0), '#f4f6f6', { at: [-0.12, 1.2, 0], scale: [1.25, 0.45, 1.05] }),
    ],
    far: [part(new THREE.IcosahedronGeometry(1.1, 0), '#b9d9e7', { scale: [1.2, 1.3, 1], vary: 0.2 })],
  },
  larch: { near: larch(), far: [part(new THREE.ConeGeometry(1.75, 4.6, 5), '#cfcfba', { at: [0, 4, 0], vary: 0.16 }), part(new THREE.ConeGeometry(1.1, 4.4, 5), '#ecece0', { at: [0, 7.2, 0], rot: [0, 0.6, 0], vary: 0.16 })] },
  dwarfPine: { near: dwarfPine(), far: [leaves([0, 0.8, 0], 1.65, 1.05, '#44704a', 0)] },
  alpenrose: { near: alpenrose() },
  crack: { near: CRACKS.map((path) => part(loft(path.map(([x, z, r]) => [x, 0, r, z]), 4), '#eaf4f8', { scale: [1, 0.05, 1], vary: 0.04 })) },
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
  beech: 0.005, copper: 0.005, lime: 0.007, cherry: 0.011, elder: 0.0025, fern: 0.03, foxglove: 0.04,
  heather: 0.016, oldHeather: 0.014, gorse: 0.01, windPine: 0.006, rowan: 0.012,
  spruce: 0.009, scots: 0.007, bogpine: 0.012, blueberry: 0.012, cotton: 0.045,
  willow: 0.012,
  larch: 0.011, dwarfPine: 0.012, alpenrose: 0.02,
  pine: 0.011, snowpine: 0.011, oak: 0.004, birch: 0.013, leafy: 0.013, featherGrass: 0.05, wormwood: 0.012, saxaul: 0.014, elm: 0.007, shrub: 0.018, reed: 0.03, reedBed: 0.03, tuft: 0.045, bloom: 0.045,
};

/** Up to three geometries per plant, from detailed to plain, shared by all chunks. Never dispose these when a chunk unloads. */
export const PLANT_GEOMETRY = Object.fromEntries(Object.entries(MODELS).map(([kind, m]) => {
  const near = merge(m.near, unseen(m.near));
  return [kind, { near, mid: m.mid ? merge(m.mid, unseen(m.mid)) : near, far: m.far ? merge(m.far) : near }];
})) as Record<PlantKind, Record<'near' | 'mid' | 'far', THREE.BufferGeometry>>;
