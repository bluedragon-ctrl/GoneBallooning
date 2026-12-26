import * as THREE from 'three';
import { COATS, type Palette } from '../../data/coats';
import { ring } from '../../data/blocks';
import { leaves, loft, moved, part, type Part, type Triple } from '../geometry';
import { hare, wolf } from './beasts';
import { deer, moose } from './hoofed';
import { ball, both, EYE, fourLegs, tube, type Shape } from './parts';

const MOSS = ['#5f8238', '#73953f', '#4f7032'];
const BLOOMS = ['#e2574c', '#f4c64a', '#f6f1e4', '#e78fb3', '#7d86d8'];
const spot = (i: number, k: number) => { const q = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return q - Math.floor(q); };

const dome = () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), 0)); return g; };

/** A tortoise as large as a house, with a small meadow and an oak on its shell. Metres. */
export function grovewalker(): Shape {
  const skin = '#8b8a5c', dark = '#6d6c49';
  const top = (x: number, z: number) => 3.1 + 3.3 * Math.sqrt(Math.max(0, 1 - (x / 6.1) ** 2 - (z / 4.7) ** 2));
  return {
    body: [
      part(dome(), '#7fa04a', { scale: [6.1, 3.3, 4.7], at: [0, 3.1, 0], jitter: 0.03, vary: 0.2 }),
      part(new THREE.CylinderGeometry(1, 0.86, 1.1, 14), '#8c6b48', { scale: [6.35, 1, 4.95], at: [0, 2.75, 0], vary: 0.25 }),
      part(new THREE.CylinderGeometry(0.84, 0.6, 0.9, 12), '#d1bd86', { scale: [6.2, 1, 4.8], at: [0, 1.85, 0] }),
      tube([[-5.6, 2.4, 0.7], [-7, 1.7, 0.35], [-7.9, 1.2, 0.06]], skin),
      tube([[-0.8, 5.6, 0.75], [-0.7, 7.4, 0.5], [-1, 8.8, 0.36]], '#7a5a44', 6), tube([[-0.8, 7.4, 0.3], [0.7, 8.9, 0.15]], '#7a5a44', 5),
      ball(2.3, '#5f8f3f', [-1.2, 10.2, 0], [1.15, 0.85, 1.1], 1, 0.2), ball(1.6, '#6f9f48', [0.9, 9.7, 0.7], [1, 0.85, 1], 1, 0.15),
      ball(1.5, '#567f3a', [-2.8, 9.4, -0.7], [1, 0.85, 1], 1, 0.15), ball(1.3, '#77a850', [-0.7, 9.4, 1.8], [1, 0.85, 1], 1, 0.12),
      ...[[3.1, 1.2, 0.5], [-3.6, 1.7, 0.6], [2.2, -2.2, 0.45]].map(([x, z, r]) => ball(r, '#a5968c', [x, top(x, z), z], [1.2, 0.8, 1], 0, 0.06)),
      ...Array.from({ length: 90 }, (_, i) => { const a = spot(i, 1) * 6.283, r = 0.35 + 0.6 * Math.sqrt(spot(i, 2)), x = Math.cos(a) * r * 5.9, z = Math.sin(a) * r * 4.5; return ball(0.17, BLOOMS[Math.floor(a * 3 + spot(i, 3)) % 5], [x, top(x, z) + 0.1, z]); }),
    ],
    moves: { eat: -0.75 },
    neckAt: [5.2, 2.7, 0],
    neck: [
      tube([[-0.8, -0.3, 1.05], [0.9, 0.3, 0.8], [2.1, 1.3, 0.68], [2.6, 1.9, 0.6]], skin, 7),
      tube([[2.0, 2.0, 0.6], [2.6, 2.15, 0.95], [3.5, 1.95, 0.85], [4.3, 1.6, 0.5], [4.5, 1.5, 0.3]], skin, 8, 0.95),
      tube([[3.0, 1.35, 0.3], [4.35, 1.2, 0.2]], '#c9b984', 5, 1.6), ball(0.75, '#7fa04a', [2.75, 2.85, 0], [1.25, 0.5, 1.05], 1, 0.04),
      ...both((z) => [ball(0.19, '#f1cf6b', [3.45, 2.3, z * 0.72]), ball(0.12, EYE, [3.54, 2.31, z * 0.8])]),
      ball(0.16, BLOOMS[0], [2.8, 3.25, 0.25]), ball(0.16, BLOOMS[2], [2.4, 3.2, -0.2]),
    ],
    legs: fourLegs(2.3, [3.5, 2.7], [-3.5, 2.7], true),
    leg: () => [tube([[0, 0.4, 1.2], [0.1, -1.1, 0.95], [0.1, -2.25, 1.1]], skin, 7), tube([[0.1, -1.95, 1.16], [0.1, -2.3, 1.2]], dark, 7)],
  };
}

/** A giant hare with antlers whose markings glow at night. `glow` holds the shining parts. */
export function moonHare(colors: Palette<'hare'>, alert: boolean): Shape {
  const shape = hare(colors, alert);
  shape.neck!.push(...both((z) => [
    tube([[0.0, 0.18, 0.024, z * 0.07], [0.04, 0.36, 0.02, z * 0.19], [0.0, 0.54, 0.016, z * 0.27], [0.08, 0.7, 0.005, z * 0.26]], '#efe6d2', 4),
    tube([[0.04, 0.35, 0.016, z * 0.19], [0.17, 0.48, 0.005, z * 0.22]], '#efe6d2', 4), tube([[0.0, 0.52, 0.014, z * 0.27], [-0.1, 0.65, 0.005, z * 0.34]], '#efe6d2', 4),
  ]));
  const light = '#a9f3ff', star = (r: number, at: Triple) => part(new THREE.OctahedronGeometry(r), light, { at });
  // marks on the antlers and eyes hang on the neck, those on the flank on the body, so both move with their part
  shape.neck!.push(star(0.045, [0.04, 0.2, 0]));
  const [nx, ny] = shape.neckAt!;
  const head = both((z) => [star(0.035, [0.08, 0.7, z * 0.26]), star(0.028, [0.17, 0.48, z * 0.22]), star(0.028, [-0.1, 0.65, z * 0.34]), star(0.024, [0.092, 0.103, z * 0.112])]);
  const flank = alert ? [[-0.2, 0.36, 0.17], [-0.1, 0.46, 0.17], [0, 0.57, 0.145], [-0.24, 0.2, 0.265], [-0.12, 0.24, 0.255], [-0.31, 0.27, 0.225]] : [[-0.34, 0.5, 0.15], [-0.2, 0.52, 0.16], [-0.05, 0.52, 0.16], [0.1, 0.48, 0.14], [-0.42, 0.42, 0.14]];
  moved(head, nx, ny, 0);
  shape.glow = [...head, ...both((z) => flank.map(([x, y, q]) => star(0.03, [x, y, z * q])))];
  return shape;
}

/* The Wild wood. */

const cos = Math.cos, sin = Math.sin;
const GREENS = ['#2f5a30', '#3c6d36', '#4f8440', '#48702f', '#628a3a'];

const BARK = '#6b5442', BARK2 = '#4d3c30', SHOULDER = 12;
/** A tree that walks. `asleep` is what it looks like while it rests: closed eyes, and roots in the ground. */
export function livingTree(): Shape & { asleep: Part[]; arms: { at: Triple; parts: Part[] }[] } {
  const crown = () => [
    ...ring(7, (a, i) => leaves([cos(a) * 4 - 0.3, 15.6 + (i % 3) * 0.6, sin(a) * 4], 2.9, 2, GREENS[i % 2])),
    ...ring(5, (a, i) => leaves([cos(a + 0.5) * 2.3 - 0.2, 18 + (i % 2) * 0.5, sin(a + 0.5) * 2.3], 2.6, 1.9, GREENS[3])), leaves([0, 20, 0], 2.4, 1.7, GREENS[4]),
  ];
  const face = (awake: boolean) => [
    ...both((s) => [
      tube([[1.95, 11.7, 0.34, s * 0.12], [1.9, 12.1, 0.42, s * 0.8], [1.2, 12.0, 0.2, s * 1.65]], BARK2, 5),
      ball(0.55, awake ? '#33261f' : BARK, [1.72, 11.05, s * 0.78], [0.7, 0.9, 1.1], 1),
      ...(awake ? [ball(0.36, '#ffc65a', [1.95, 11.05, s * 0.78], undefined, 1), ball(0.13, EYE, [2.29, 11.05, s * 0.78]), ball(0.44, BARK, [1.93, 11.33, s * 0.8], [1, 0.62, 1.1], 1)] : [part(new THREE.BoxGeometry(0.2, 0.12, 0.95), '#2d211b', { at: [2.06, 10.95, s * 0.8], rot: [s * 0.16, 0, 0] })]),
      tube([[1.85, 10.2, 0.26, s * 0.55], [1.7, 9.4, 0.3, s * 1.05], [1.55, 8.6, 0.16, s * 1.15]], BARK, 5), // cheeks
    ]),
    tube([[1.85, 11.4, 0.24], [2.5, 10.3, 0.46], [2.35, 9.75, 0.34], [1.8, 9.6, 0.2]], BARK, 6), ball(0.32, '#2d211b', [1.88, 8.95, 0], awake ? [0.6, 0.8, 2.6] : [0.6, 0.28, 2.6]),
    ...Array.from({ length: 13 }, (_, i) => { const z = (i - 6) * 0.21; return part(new THREE.ConeGeometry(0.24, 2.7 - Math.abs(i - 6) * 0.27, 4), i % 2 ? '#7f9a4a' : '#6a8740', { rot: [Math.PI, 0, 0], at: [1.95 - Math.abs(z) * 0.3, 7.5 + Math.abs(i - 6) * 0.13, z] }); }), // a beard of moss
  ];
  const moss = () => [...both((s) => [leaves([-0.1, 13, s * 1.6], 1.2, 0.65, '#6f9440'), leaves([-1.5, 9.5, s * 0.8], 0.7, 1.3, '#5f843a', 0)])];
  // written where they hang when it stands, then moved to the shoulder
  const arm = (s: number): Part[] => { const reach = s > 0 ? 2.6 : 0; return [ // one arm reaches out, the other hangs
    tube([[0.1, 12.2, 1.05, s * 1.1], [0.3, 12.4, 0.8, s * 2.8], [1 + reach * 0.5, 9.7 + reach * 0.4, 0.62, s * 5.1], [2 + reach, 7 + reach, 0.5, s * 5.7]], BARK, 6),
    ...[-1, 0, 1, 2].map((i) => tube([[2 + reach, 7.1 + reach, 0.28, s * 5.7 + i * 0.16], [2.6 + reach * 1.25 - Math.abs(i) * 0.1, 5.9 + reach * 1.05, 0.17, s * 5.9 + i * 0.5], [2.7 + reach * 1.3, 4.6 + reach * 1.2, 0.03, s * 6 + i * 0.75]], BARK2, 4)),
    tube([[0.5, 11.6, 0.2, s * 3.5], [-0.6, 13, 0.06, s * 4.4]], BARK2, 4), leaves([-0.7, 13.2, s * 4.5], 0.9, 0.7, GREENS[2], 0),
    leaves([0.7 + reach * 0.5, 10.4 + reach * 0.4, s * 5], 0.75, 0.5, '#6f9440', 0),
  ]; };
  return {
    body: [part(loft([[-0.1, 6.1, 1.2], [-0.05, 6.8, 1.85], [0, 8, 1.8], [0.2, 11, 1.8], [0.1, 13.5, 1.4], [0, 17, 0.6]], 9), BARK), ...crown(), ...face(true), ...moss()],
    arms: [1, -1].map((s) => ({ at: [0.1, SHOULDER, s * 1.1], parts: moved(arm(s), -0.1, -SHOULDER, -s * 1.1) })),
    legs: [1, -1].map((s) => ({ at: [0, 6.8, s * 1.35], back: false })),
    leg: () => [
      tube([[-0.1, 0.8, 1.25], [0.5, -2.6, 0.98], [0, -5.6, 0.85], [0.1, -6.6, 1.25]], BARK, 7),
      ...ring(7, (a, i) => tube([[cos(a) * 0.5, -5.9, 0.5, sin(a) * 0.5], [cos(a) * 1.6, -6.45, 0.34, sin(a) * 1.1], [cos(a + 0.2) * (2.6 + (i % 2) * 0.6), -6.75, 0.08, sin(a + 0.2) * 1.5]], BARK2, 5)),
    ],
    asleep: [
      part(loft([[0, -1.5, 3], [0, 0.8, 2.3], [0.1, 4, 1.95], [0, 8, 1.8], [0.2, 11, 1.8], [0.1, 13.5, 1.4], [0, 17, 0.6]], 9), BARK),
      ...ring(8, (a) => tube([[cos(a) * 1.5, 2.4, 0.55, sin(a) * 1.5], [cos(a) * 3, 0.5, 0.5, sin(a) * 3], [cos(a) * 5, -0.7, 0.2, sin(a) * 5]], BARK2, 5)),
      ...both((s) => [tube([[0.1, 11.8, 0.95, s * 1.1], [0.3, 13.8, 0.65, s * 3], [0.5, 16, 0.25, s * 4.6]], BARK, 6)]), ...crown(), ...face(false), ...moss(),
    ],
  };
}

/** What makes a stag the Old antlered one: moss, branches for antlers with small trees on them, and mushrooms that shine. At a deer's size 1. */
export function antlered({ coat }: Palette<'antlered'>): Shape {
  const stag = deer({ ...COATS.deer, coat });
  const wood = '#6d5743';
  const cap = (at: Triple, r: number) => part(new THREE.ConeGeometry(r * 1.6, r * 1.3, 7), '#8ff5d0', { at, vary: 0.05 });
  const tree = (x: number, y: number, z: number, r: number) => [tube([[x, y - 0.12, 0.025, z], [x, y + r, 0.015, z]], wood, 4), leaves([x, y + r * 1.0, z], r, r * 0.8, GREENS[1], 0), leaves([x + r * 0.2, y + r * 1.7, z], r * 0.72, r * 0.7, GREENS[4], 0)];
  return {
    ...stag,
    moves: { eat: -0.55 },
    body: [
      ...stag.body,
      ...[-0.75, -0.45, -0.12, 0.2, 0.5, 0.75].map((x, i) => leaves([x, 1.68 + (i > 3 ? 0.06 : 0), 0], 0.29, 0.16, MOSS[i % 3])),
      ...both((s) => Array.from({ length: 11 }, (_, i) => { const long = 0.22 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 0.11; return part(new THREE.ConeGeometry(0.085, long, 4), MOSS[(i * 2) % 3], { rot: [Math.PI - s * 0.1, 0, 0], at: [-0.8 + i * 0.155, 1.64 - long / 2, s * 0.31] }); })),
      ...[[-0.55, 0.08], [0.1, -0.1], [0.42, 0.1]].flatMap(([x, z]) => ring(6, (a, i) => part(new THREE.ConeGeometry(0.05, 0.36, 4), i % 2 ? '#4f8a3d' : '#61993f', { scale: [1, 1, 0.2], rot: [0.9, a, 0], at: [x + sin(a) * 0.13, 1.88, z + cos(a) * 0.13] }))),
    ],
    neck: [
      ...stag.neck!,
      ...Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(0.085, 0.5 - i * 0.03, 4), MOSS[i % 3], { rot: [Math.PI, 0, 0], at: [0.2 + i * 0.035, -0.05 + i * 0.1, (i % 3 - 1) * 0.09] })),
      ...both((s) => [
        tube([[0.36, 1.02, 0.075, s * 0.09], [0.12, 1.42, 0.07, s * 0.42], [0.14, 1.95, 0.055, s * 0.8], [0.5, 2.45, 0.02, s * 0.92]], wood, 5),
        tube([[0.13, 1.4, 0.05, s * 0.4], [0.5, 1.66, 0.032, s * 0.55], [0.66, 2.0, 0.012, s * 0.52]], wood, 4),
        tube([[0.14, 1.8, 0.05, s * 0.7], [-0.3, 2.1, 0.035, s * 1.0], [-0.42, 2.5, 0.012, s * 1.05]], wood, 4),
        tube([[0.13, 1.6, 0.04, s * 0.55], [0.1, 1.72, 0.03, s * 1.0], [0.16, 1.95, 0.01, s * 1.3]], wood, 4),
        ...tree(0.5, 2.42, s * 0.92, 0.27), ...tree(-0.42, 2.45, s * 1.05, 0.24), ...tree(0.16, 1.93, s * 1.3, 0.19), ...tree(0.66, 1.98, s * 0.52, 0.15),
      ]),
    ],
    headGlow: both((s) => [
      cap([0.12, 1.53, s * 0.42], 0.075), cap([0.2, 1.36, s * 0.3], 0.05), cap([0.14, 2.02, s * 0.76], 0.08), cap([0.38, 1.66, s * 0.5], 0.055),
      cap([-0.12, 2.03, s * 0.88], 0.065), cap([0.02, 1.76, s * 0.88], 0.05),
      part(new THREE.OctahedronGeometry(0.05), '#d8fff0', { at: [0.56, 0.98, s * 0.14] }),
    ]),
  };
}

/* The Pine forest. */

const sprig = ([x, y, z]: Triple, h: number): Part[] => [
  tube([[x, y - h * 0.15, h * 0.035, z], [x, y + h * 0.3, h * 0.025, z]], '#5b4336', 4), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(h * (0.21 - i * 0.05), h * 0.42, 6), ['#3d7352', '#4d8a5c', '#66a368'][i], { at: [x, y + h * (0.36 + i * 0.22), z], rot: [0, i, 0], vary: 0.16 })),
];
/** An old bull moose as high as the trees, with a small forest on its back. Written at a moose's size 1. */
export function mossback(): Shape {
  const s = moose({ ...COATS.moose, coat: '#6a5748', dark: '#4a3d35' }, { antlers: true });
  return {
    ...s,
    moves: { eat: -0.55 },
    body: [
      ...s.body, ...([[-1.0, 2.3], [-0.65, 2.32], [-0.25, 2.36], [0.15, 2.52], [0.5, 2.7], [0.85, 2.58]] as const).map(([x, y], i) => leaves([x, y, 0], 0.36, 0.17, MOSS[i % 3])),
      ...both((q) => Array.from({ length: 12 }, (_, i) => { const long = 0.3 + ((i * 7 + (q > 0 ? 3 : 0)) % 5) * 0.13; return part(new THREE.ConeGeometry(0.1, long, 4), MOSS[(i * 2) % 3], { rot: [Math.PI - q * 0.12, 0, 0], at: [-1.05 + i * 0.17, (i > 7 ? 2.44 : 2.28) - long / 2, q * 0.4] }); })),
      ...sprig([-1.0, 2.42, 0.05], 0.8), ...sprig([-0.68, 2.44, -0.16], 1.25), ...sprig([-0.4, 2.44, 0.17], 0.9), ...sprig([-0.08, 2.56, -0.08], 1.5), ...sprig([0.26, 2.7, 0.14], 1.0), ...sprig([0.5, 2.76, -0.12], 0.7),
      ball(0.14, '#8f9088', [-0.72, 2.45, 0.2], [1.2, 0.8, 1]),
    ],
    neck: [
      ...s.neck!, ...Array.from({ length: 7 }, (_, i) => part(new THREE.ConeGeometry(0.11, 0.75 - Math.abs(i - 3) * 0.1, 4), MOSS[i % 3], { rot: [Math.PI, 0, 0], at: [0.22 + i * 0.11, -0.3 + i * 0.035, (i % 3 - 1) * 0.1] })),
      leaves([0.66, 0.66, 0], 0.22, 0.09, MOSS[1], 0),
      ...both((q) => [
        leaves([0.5, 0.97, q * 1.05], 0.36, 0.09, MOSS[0], 0), leaves([0.42, 1.2, q * 1.36], 0.26, 0.08, MOSS[1], 0), ...sprig([0.42, 1.24, q * 1.32], 0.42), ...sprig([0.72, 1.0, q * 1.08], 0.3),
        ...[0, 1, 2, 3].map((i) => part(new THREE.ConeGeometry(0.035, 0.34 + (i % 2) * 0.2, 3), '#a9b884', { rot: [Math.PI, 0, 0], at: [0.12 + i * 0.26, 0.74 - (i % 2) * 0.08, q * (1.08 + (i % 2) * 0.12)] })),
      ]),
    ],
  };
}

/** A pale wolf as high as a house, with marks like northern lights. `glow` hangs on the body, `headGlow` on the neck. */
export function northernWolf(): Shape {
  const s = wolf({ ...COATS.wolf, coat: '#aab7cc', back: '#7f8fb0', belly: '#e8eef6', eyes: '#d6fff0' }), G = '#8dffd0', V = '#b79bff';
  const line = (path: readonly Triple[], c: string, r = 0.018) => tube(path.map(([x, y, z], i) => [x, y, i && i < path.length - 1 ? r : r * 0.3, z] as const), c, 4);
  // how far out the flank is, so that the marks lie on the fur
  const side = (x: number, y: number) => { const r = x < -0.35 ? 0.255 : x < 0.2 ? 0.25 + ((x + 0.35) / 0.55) * 0.1 : 0.35; return 0.79 * Math.sqrt(Math.max(0.01, r * r - (y - 1.08) ** 2)) + 0.02; };
  const wave = (q: number, from: number, to: number, y: number, high: number, c: string, r: number) => line(Array.from({ length: 15 }, (_, i): Triple => { const x = from + ((to - from) * i) / 14, h = y + sin(i * 0.95) * high; return [x, h, q * side(x, h)]; }), c, r);
  return {
    ...s,
    moves: { eat: -0.5 },
    neck: [...s.neck!, ...both((q) => Array.from({ length: 6 }, (_, i) => part(new THREE.ConeGeometry(0.1, 0.42, 4), i % 2 ? '#aab7cc' : '#e8eef6', { rot: [0, 0, 1.9 + i * 0.12], at: [-0.06 + (i % 2) * 0.06, 0.32 - i * 0.1, q * (0.08 + i * 0.045)] })))],
    glow: both((q) => [
      wave(q, -0.86, 0.5, 1.17, 0.045, G, 0.017), wave(q, -0.76, 0.34, 1.07, 0.04, '#7fd8ff', 0.013), wave(q, -0.62, 0.2, 0.98, 0.035, V, 0.011),
      ...[[-0.7, 1.12, 0.022], [-0.3, 1.13, 0.026], [0.06, 1.13, 0.02], [0.3, 1.03, 0.026], [-0.45, 1.02, 0.018]].map(([x, y, r]) => part(new THREE.OctahedronGeometry(r), '#e6fff6', { at: [x, y, q * side(x, y)] })),
      line([[-0.94, 1.12, q * 0.12], [-1.14, 0.98, q * 0.17], [-1.34, 0.7, q * 0.18], [-1.45, 0.46, q * 0.1]], G, 0.015),
    ]),
    headGlow: both((q) => [
      line([[0.62, 0.45, q * 0.02], [0.52, 0.55, q * 0.06], [0.42, 0.57, q * 0.13], [0.34, 0.5, q * 0.2], [0.3, 0.4, q * 0.24], [0.33, 0.3, q * 0.245]], G, 0.012), part(new THREE.OctahedronGeometry(0.042), '#d6fff0', { at: [0.575, 0.427, q * 0.125] }),
    ]),
  };
}
