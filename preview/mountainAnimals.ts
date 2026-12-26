import * as THREE from 'three';
import { moved, part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, fourLegs, tube, wing, type Shape } from '../src/render/animals/parts';

/* Drafts for the Mountains: chamois, ibex, marmot and the griffin. */

const hoofedLeg = (c: string, low: string, hoof: string, thick = 1) => (back: boolean): Part[] => [
  tube(back ? [[-0.03, 0.14, 0.23 * thick], [0.07, -0.26, 0.13 * thick], [-0.1, -0.52, 0.07 * thick]] : [[0, 0.1, 0.17 * thick], [0.02, -0.28, 0.1 * thick], [0, -0.52, 0.068 * thick]], c, 5),
  tube([[back ? -0.1 : 0, -0.48, 0.07 * thick], [back ? -0.03 : 0, -0.9, 0.055 * thick]], low, 5),
  part(new THREE.CylinderGeometry(0.06 * thick, 0.09 * thick, 0.13, 5), hoof, { at: [back ? -0.01 : 0.02, -0.95, 0] }),
];

/** Chamois, back at 1.35 m: light and long-legged, with a striped face and short horns that hook backwards. */
export function chamois(kid = false, { coat, belly, dark, face, horns } = { coat: '#b98250', belly: '#ecd5ab', dark: '#3d2a22', face: '#f6e7c8', horns: '#27201f' }): Shape {
  return {
    body: [
      tube([[-0.82, 1.18, 0.1], [-0.7, 1.2, 0.3], [-0.3, 1.18, 0.33], [0.2, 1.15, 0.33], [0.52, 1.22, 0.33], [0.76, 1.3, 0.18]], coat, 7, 0.8),
      tube([[-0.5, 0.93, 0.08], [0, 0.89, 0.14], [0.45, 0.94, 0.12]], belly, 5),
      tube([[-0.8, 1.31, 0.03], [-0.6, 1.47, 0.06], [-0.2, 1.485, 0.06], [0.25, 1.46, 0.06], [0.62, 1.53, 0.05]], dark, 5, 1.3),
      ball(0.2, belly, [-0.75, 1.13, 0], [0.8, 1, 0.9]), part(new THREE.ConeGeometry(0.075, 0.28, 4), dark, { at: [-0.9, 1.14, 0], rot: [0, 0, 2.8] }),
    ],
    neckAt: [0.6, 1.3, 0],
    neck: [
      tube([[-0.12, -0.12, 0.27], [0.12, 0.24, 0.18], [0.27, 0.6, 0.13], [0.32, 0.72, 0.1]], coat, 6, 0.8), tube([[0.14, -0.02, 0.12], [0.26, 0.28, 0.08], [0.37, 0.56, 0.06]], belly, 5),
      tube([[0.18, 0.72, 0.09], [0.33, 0.75, 0.155], [0.55, 0.68, 0.12], [0.78, 0.57, 0.075]], face, 6, 0.85), ball(0.055, dark, [0.8, 0.59, 0]),
      tube([[0.2, 0.82, 0.05], [0.34, 0.885, 0.06], [0.52, 0.795, 0.04]], coat, 5),
      ...both((z) => [
        tube([[0.24, 0.79, 0.055, z * 0.1], [0.47, 0.74, 0.055, z * 0.105], [0.72, 0.6, 0.025, z * 0.055]], dark, 4), ball(0.032, EYE, [0.46, 0.79, z * 0.122]),
        part(new THREE.ConeGeometry(0.07, 0.3, 4), coat, { at: [0.2, 0.87, z * 0.19], rot: [z * 0.95, 0, 0.35] }),
        ...(kid ? [] : [tube([[0.35, 0.86, 0.042, z * 0.06], [0.38, 1.13, 0.034, z * 0.085], [0.32, 1.27, 0.028, z * 0.1], [0.2, 1.27, 0.02, z * 0.105], [0.15, 1.17, 0.006, z * 0.105]], horns, 5)]),
      ]),
    ],
    legs: fourLegs(1.02, [0.48, 0.15], [-0.55, 0.15]), leg: hoofedLeg(coat, dark, '#1f1818', 0.95),
  };
}

const CURVE = (n: number, r: number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * 2.75; return [r * (Math.cos(a) - 1), r * 1.08 * Math.sin(a)]; });

/** Ibex, back at 1.5 m: heavy and short-legged. The horns of a buck sweep back over its shoulders in ridges; does and kids have short ones. */
export function ibex(kind: 'buck' | 'doe' | 'kid', c = kind === 'buck' ? { coat: '#8a705b', belly: '#dccbb0', dark: '#4c392f', horns: '#a08a6c', ridges: '#6f5c48' } : { coat: '#ac8a66', belly: '#e6d5b6', dark: '#6a5040', horns: '#97816a', ridges: '#6f5c48' }): Shape {
  const buck = kind === 'buck', r = buck ? 0.66 : 0.34, n = buck ? 11 : 6, curve = CURVE(n, r), thick = (i: number) => (buck ? 0.115 : 0.05) * (1 - (0.82 * i) / (n - 1));
  const spread = (i: number, z: number) => z * (0.085 + (buck ? 0.34 : 0.1) * (i / (n - 1)) ** 1.4), at = (i: number, z: number): Ring => [0.3 + curve[i][0], 0.72 + curve[i][1], thick(i), spread(i, z)];
  return {
    body: [
      tube([[-0.92, 1.18, 0.14], [-0.8, 1.2, 0.38], [-0.35, 1.17, 0.44], [0.2, 1.17, 0.46], [0.6, 1.25, 0.45], [0.88, 1.32, 0.24]], c.coat, 7, 0.8),
      tube([[-0.6, 0.86, 0.1], [0, 0.8, 0.2], [0.5, 0.86, 0.17]], c.belly, 5),
      tube([[-0.88, 1.36, 0.03], [-0.7, 1.55, 0.05], [-0.2, 1.585, 0.06], [0.3, 1.6, 0.06], [0.68, 1.68, 0.05]], c.dark, 5, 1.2),
      ball(0.24, c.belly, [-0.86, 1.1, 0], [0.7, 1, 0.9]), part(new THREE.ConeGeometry(0.09, 0.3, 4), c.dark, { at: [-1.0, 1.24, 0], rot: [0, 0, 2.2] }),
    ],
    neckAt: [0.72, 1.36, 0],
    neck: [
      tube([[-0.16, -0.14, 0.38], [0.1, 0.18, 0.27], [0.24, 0.48, 0.19], [0.28, 0.62, 0.13]], c.coat, 6, 0.78),
      tube([[0.12, 0.58, 0.12], [0.3, 0.63, 0.19], [0.54, 0.52, 0.145], [0.8, 0.36, 0.1]], c.coat, 6, 0.85), tube([[0.72, 0.4, 0.1], [0.86, 0.32, 0.085]], c.belly, 6, 0.9), ball(0.06, c.dark, [0.9, 0.36, 0], [0.7, 0.9, 1.1]),
      ...(buck ? [tube([[0.6, 0.38, 0.075], [0.6, 0.18, 0.085], [0.52, -0.06, 0.012]], c.dark, 5, 0.8)] : []),
      ...both((z) => [
        ball(0.035, EYE, [0.44, 0.63, z * 0.145]), part(new THREE.ConeGeometry(0.075, 0.28, 4), c.coat, { at: [0.15, 0.62, z * 0.26], rot: [z * 1.45, 0, 0.3] }),
        ...(kind === 'kid' ? [tube([[0.28, 0.76, 0.03, z * 0.07], [0.25, 0.92, 0.008, z * 0.09]], c.ridges, 4)] : [
          tube(curve.map((_, i) => at(i, z)), c.horns, 6, 1),
          ...(buck ? Array.from({ length: 8 }, (_, i) => { const a = at(i, z), b = at(i + 1, z), t = 0.35; const q = (k: number): Ring => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] * 1.22, a[3]! + (b[3]! - a[3]!) * k]; return tube([q(t), q(t + 0.32)], c.ridges, 6); }) : []),
        ]),
      ]),
    ],
    legs: fourLegs(1.0, [0.52, 0.2], [-0.62, 0.2]), leg: hoofedLeg(c.coat, c.dark, '#2a211d', 1.25),
  };
}

/** Marmot, 1.05 m tall when it looks out: round and heavy, with a dark crown, a pale muzzle and a bushy tail. */
export function marmot(pose: 'look' | 'feed', { coat, belly, dark, muzzle } = { coat: '#94806c', belly: '#cf8f4e', dark: '#453733', muzzle: '#eadcc0' }): Part[] {
  const up = pose === 'look', h: Triple = up ? [0.1, 0.9, 0] : [0.6, 0.42, 0];
  return [
    ...(up ? [
      tube([[-0.08, 0.02, 0.24], [-0.1, 0.2, 0.33], [-0.04, 0.48, 0.29], [0.03, 0.72, 0.2], [0.07, 0.86, 0.14]], coat, 8), tube([[0.08, 0.08, 0.2], [0.09, 0.26, 0.25], [0.09, 0.5, 0.2], [0.13, 0.76, 0.1]], belly, 7),
      tube([[-0.24, 0.12, 0.08], [-0.5, 0.07, 0.12], [-0.72, 0.1, 0.1], [-0.84, 0.16, 0.03]], dark, 6),
    ] : [
      tube([[-0.56, 0.24, 0.12], [-0.36, 0.31, 0.29], [0.02, 0.34, 0.31], [0.32, 0.36, 0.24], [0.5, 0.4, 0.17]], coat, 8), tube([[-0.36, 0.14, 0.14], [0.05, 0.16, 0.2], [0.42, 0.26, 0.15]], belly, 7),
      tube([[-0.5, 0.25, 0.08], [-0.74, 0.22, 0.12], [-0.96, 0.24, 0.1], [-1.08, 0.3, 0.03]], dark, 6),
    ]),
    ball(0.19, coat, h, [1.1, 0.92, 1], 1), ball(0.15, dark, [h[0] - 0.02, h[1] + 0.075, 0], [1.1, 0.75, 0.95], 1), ball(0.115, muzzle, [h[0] + 0.155, h[1] - 0.045, 0], [1, 0.8, 0.95], 1), ball(0.036, '#2a1c1a', [h[0] + 0.27, h[1] - 0.015, 0]),
    part(new THREE.BoxGeometry(0.02, 0.07, 0.05), '#f7efdc', { at: [h[0] + 0.255, h[1] - 0.095, 0] }),
    ...both((s) => [
      ball(0.055, dark, [h[0] - 0.08, h[1] + 0.12, s * 0.14], [0.6, 1, 0.9]), ball(0.034, EYE, [h[0] + 0.135, h[1] + 0.045, s * 0.128], undefined, 1),
      ...(up ? [ball(0.17, coat, [0, 0.14, s * 0.2], [1.15, 1, 0.7]), tube([[0, 0.04, 0.055, s * 0.18], [0.3, 0.035, 0.045, s * 0.2]], dark, 5), tube([[0.04, 0.66, 0.08, s * 0.19], [0.22, 0.46, 0.06, s * 0.17], [0.33, 0.53, 0.035, s * 0.07]], coat, 5)]
        : [ball(0.18, coat, [-0.34, 0.2, s * 0.18], [1.2, 1, 0.7]), tube([[-0.36, 0.05, 0.05, s * 0.23], [-0.12, 0.04, 0.04, s * 0.24]], dark, 5), tube([[0.34, 0.3, 0.085, s * 0.15], [0.42, 0.05, 0.05, s * 0.17], [0.54, 0.035, 0.04, s * 0.17]], dark, 5)]),
    ]),
  ];
}

const G = { fur: '#c8924c', light: '#e6c28a', brown: '#7d5232', mid: '#ad7740', dark: '#47311f', head: '#f4e8cd', beak: '#e9b338', claws: '#33271f', eye: '#f39a1f' };

/** Head and neck, from where the neck leaves the chest. */
const griffinHead = (): Part[] => [
  tube([[-0.45, -0.75, 1.12], [0.15, 0.1, 0.95], [0.45, 0.95, 0.72], [0.6, 1.6, 0.56]], G.mid, 9, 0.85),
  // a collar of pointed feathers, in rows that overlap
  ...[0, 1, 2].flatMap((row) => Array.from({ length: 9 }, (_, i) => { const a = ((i + (row % 2) / 2) / 9) * Math.PI * 2, r = 0.95 - row * 0.17, x = 0.05 + row * 0.2, y = 0.05 + row * 0.55; return part(new THREE.ConeGeometry(0.27, 0.95, 4), [G.brown, G.mid, G.head][row], { rot: [Math.PI - Math.sin(a) * -0.32, 0, Math.cos(a) * 0.32 - 0.2], at: [x + Math.cos(a) * r * 0.95, y, Math.sin(a) * r * 0.85] }); })),
  tube([[0.3, 1.45, 0.4], [0.62, 1.8, 0.66], [1.05, 1.9, 0.6], [1.42, 1.78, 0.38]], G.head, 8, 0.85),
  tube([[1.3, 1.82, 0.36], [1.7, 1.82, 0.28], [2.0, 1.62, 0.18], [2.08, 1.3, 0.03]], G.beak, 6, 0.75), tube([[1.3, 1.56, 0.17], [1.76, 1.5, 0.09]], G.beak, 5),
  ...both((s) => [
    ball(0.13, G.eye, [1.12, 1.98, s * 0.44], [1.1, 1, 0.6], 1), ball(0.07, EYE, [1.17, 1.98, s * 0.51], [1, 1, 0.5], 1),
    tube([[0.72, 2.2, 0.08, s * 0.44], [1.12, 2.17, 0.1, s * 0.48], [1.42, 2.0, 0.05, s * 0.34]], G.mid, 4),
    part(new THREE.ConeGeometry(0.17, 0.95, 4), G.mid, { rot: [s * 0.32, 0, 0.62], at: [0.32, 2.62, s * 0.42] }), part(new THREE.ConeGeometry(0.1, 0.6, 4), G.head, { rot: [s * 0.32, 0, 0.62], at: [0.4, 2.52, s * 0.46] }),
  ]),
];
const talons = (x: number, y: number, z: number, s = 1): Part[] => [-0.42, 0, 0.42].flatMap((a) => [
  tube([[x, y + 0.1, 0.16 * s, z], [x + 0.42 * s * Math.cos(a), y + 0.1, 0.13 * s, z + 0.42 * s * Math.sin(a)]], G.beak, 5), tube([[x + 0.4 * s * Math.cos(a), y + 0.12, 0.1 * s, z + 0.4 * s * Math.sin(a)], [x + 0.72 * s * Math.cos(a), y - 0.06, 0.01, z + 0.72 * s * Math.sin(a)]], G.claws, 4),
]);
const tuft = (x: number, y: number, z: number, turn: number): Part[] => [part(new THREE.OctahedronGeometry(1), G.dark, { scale: [0.62, 0.26, 0.26], rot: [0, turn, 0], at: [x, y, z] })];

/** Griffin, 5 m tall at the ears when it lies on its ledge; 14 m from wing tip to wing tip in the air. */
export function griffin(pose: 'rest' | 'fly'): Part[] {
  if (pose === 'fly') return [
    tube([[-2.9, 0.05, 0.4], [-2.3, 0.1, 0.92], [-1.1, 0, 0.8], [0.4, 0, 1.0], [1.5, 0.1, 1.05], [2.1, 0.25, 0.7]], G.fur, 9, 0.85), tube([[-1.9, -0.45, 0.4], [-0.6, -0.5, 0.5], [0.9, -0.5, 0.62]], G.light, 6),
    ...moved(griffinHead().map((q) => { for (let i = 0; i < q.pos.length; i += 3) { const x = q.pos[i], y = q.pos[i + 1], k = -0.75 * Math.min(1, Math.max(0, (y + 0.4) / 1.6)); q.pos[i] = x * Math.cos(k) - y * Math.sin(k); q.pos[i + 1] = x * Math.sin(k) + y * Math.cos(k); } return q; }), 1.9, 0.35, 0),
    tube([[-2.8, 0.05, 0.2], [-3.9, -0.15, 0.13], [-5, 0.15, 0.11], [-5.8, 0.5, 0.1]], G.fur, 5), ...tuft(-6.2, 0.6, 0, 0),
    ...both((s) => [
      tube([[1.2, -0.35, 0.45, s * 0.55], [1.5, -1.05, 0.3, s * 0.6]], G.mid, 6), tube([[1.45, -0.95, 0.17, s * 0.6], [0.8, -1.3, 0.14, s * 0.6]], G.beak, 5), ...talons(0.75, -1.45, s * 0.6, -0.8),
      ball(0.8, G.fur, [-2.15, -0.1, s * 0.5], [1.15, 0.95, 0.65], 1), tube([[-2.3, -0.35, 0.45, s * 0.6], [-3.3, -0.65, 0.26, s * 0.6], [-4.2, -0.55, 0.2, s * 0.6], [-4.6, -0.6, 0.2, s * 0.6]], G.fur, 6),
      wing(s, [[0.4, 1.6, -0.9, 0.55], [2.6, 2.1, -0.9, 1.15], [4.5, 1.7, -0.7, 1.5]], G.brown), wing(s, [[0.45, 1.62, 0.5, 0.63], [2.6, 2.15, 0.95, 1.23], [4.5, 1.75, 0.8, 1.58]], G.light), wing(s, [[0.45, 0.6, -0.25, 0.6], [2.6, 1.05, 0.05, 1.2], [4.5, 0.9, 0.1, 1.55]], G.mid),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const z = 0.4 + i * 0.58, y = z < 2.6 ? 0.55 + (z - 0.4) * 0.27 : 1.15 + (z - 2.6) * 0.18; return wing(s, [[z, -0.6, -1.75, y - 0.03], [z + 0.44, -0.6, -1.9 + i * 0.04, y + 0.08], [z + 0.62, -0.6, -1.45, y + 0.12]], i % 2 ? G.dark : '#553a26'); }),
      ...[0, 1, 2, 3, 4, 5].map((i) => wing(s, [[4.4 - (i > 3 ? 0.15 : 0), 1.72 - i * 0.42, 1.28 - i * 0.42, 1.5], [7 - i * i * 0.075, 1.2 - i * 0.62, 0.95 - i * 0.62, 2.15 - i * 0.06]], i % 2 ? '#553a26' : G.dark)),
    ]),
  ];
  return [
    tube([[-2.75, 0.75, 0.45], [-2.3, 1.05, 0.98], [-1.1, 1.15, 0.92], [0.3, 1.45, 1.05], [1.2, 1.75, 1.12], [1.85, 1.95, 0.75]], G.fur, 9, 0.85), tube([[1.3, 0.85, 0.5], [2.0, 1.45, 0.55], [2.2, 2.0, 0.4]], G.mid, 7),
    ...moved(griffinHead(), 1.35, 2.25, 0),
    tube([[-2.6, 0.7, 0.2], [-3.5, 0.28, 0.14, 0.2], [-3.9, 0.2, 0.13, 1.1], [-3.3, 0.18, 0.12, 2.0], [-2.4, 0.18, 0.11, 2.2]], G.fur, 5), ...tuft(-2, 0.24, 2.15, 0.15),
    ...both((s) => [
      ball(1, G.fur, [-1.85, 0.9, s * 0.72], [1.15, 0.95, 0.6], 1), tube([[-2.1, 0.32, 0.28, s * 1.0], [-1.1, 0.28, 0.25, s * 1.08], [-0.6, 0.24, 0.3, s * 1.1]], G.fur, 6), ...[-0.18, 0, 0.18].map((a) => ball(0.15, G.light, [-0.4, 0.2, s * 1.1 + a], [1.3, 0.9, 0.9])),
      tube([[1.2, 1.5, 0.6, s * 0.62], [1.1, 0.75, 0.42, s * 0.8], [1.45, 0.4, 0.3, s * 0.82]], G.mid, 6), tube([[1.3, 0.36, 0.2, s * 0.82], [2.7, 0.22, 0.17, s * 0.82]], G.beak, 6), ...talons(2.7, 0.08, s * 0.82, 1.1),
      // the folded wing: long feathers below, shorter ones over them, and the bend of the wing in front
      ...[0, 1, 2, 3, 4].map((i) => tube([[1.1, 1.85 + i * 0.2, 0.2, s * (1.08 - i * 0.03), 0.3], [-1.6, 1.45 + i * 0.27, 0.26, s * (1.12 - i * 0.05), 0.25], [-3.3 - i * 0.22, 1.35 + i * 0.32, 0.17, s * (0.8 - i * 0.05), 0.3], [-3.8 - i * 0.24, 1.35 + i * 0.35, 0.02, s * (0.68 - i * 0.05)]], i % 2 ? G.dark : '#5f412b', 5)),
      ...[0, 1, 2, 3].map((i) => tube([[1.45, 2.0 + i * 0.24, 0.15, s * (1.14 - i * 0.03), 0.3], [0.7, 1.84 + i * 0.27, 0.25, s * (1.27 - i * 0.04), 0.3], [-0.6, 1.72 + i * 0.29, 0.25, s * (1.26 - i * 0.05), 0.25], [-1.7 - i * 0.12, 1.65 + i * 0.32, 0.03, s * (1.2 - i * 0.05), 0.4]], i % 2 ? G.mid : G.brown, 5)),
      tube([[1.2, 1.6, 0.3, s * 1.06], [1.42, 2.3, 0.46, s * 1.12], [1.0, 2.88, 0.44, s * 1.06], [0.1, 2.98, 0.26, s * 1.0], [-1, 2.78, 0.05, s * 0.95]], G.light, 7, 0.75),
    ]),
  ];
}
