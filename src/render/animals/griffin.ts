import * as THREE from 'three';
import { moved, part, type Part, type Triple } from '../geometry';
import { ball, both, EYE, tube, wing, type Shape } from './parts';

/* The griffin of the Mountains, legendary: a lion with the head, the wings and the claws of an eagle. */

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

/** Lying on its ledge with folded wings, 5 m tall at the ears. */
export const griffin = (): Shape => ({
  moves: { eat: -0.42 },
  neckAt: [1.35, 2.25, 0],
  neck: griffinHead(),
  body: [
    tube([[-2.75, 0.75, 0.45], [-2.3, 1.05, 0.98], [-1.1, 1.15, 0.92], [0.3, 1.45, 1.05], [1.2, 1.75, 1.12], [1.85, 1.95, 0.75]], G.fur, 9, 0.85), tube([[1.3, 0.85, 0.5], [2.0, 1.45, 0.55], [2.2, 2.0, 0.4]], G.mid, 7),
    tube([[-2.6, 0.7, 0.2], [-3.5, 0.28, 0.14, 0.2], [-3.9, 0.2, 0.13, 1.1], [-3.3, 0.18, 0.12, 2.0], [-2.4, 0.18, 0.11, 2.2]], G.fur, 5), ...tuft(-2, 0.24, 2.15, 0.15),
    ...both((s) => [
      ball(1, G.fur, [-1.85, 0.9, s * 0.72], [1.15, 0.95, 0.6], 1), tube([[-2.1, 0.32, 0.28, s * 1.0], [-1.1, 0.28, 0.25, s * 1.08], [-0.6, 0.24, 0.3, s * 1.1]], G.fur, 6), ...[-0.18, 0, 0.18].map((a) => ball(0.15, G.light, [-0.4, 0.2, s * 1.1 + a], [1.3, 0.9, 0.9])),
      tube([[1.2, 1.5, 0.6, s * 0.62], [1.1, 0.75, 0.42, s * 0.8], [1.45, 0.4, 0.3, s * 0.82]], G.mid, 6), tube([[1.3, 0.36, 0.2, s * 0.82], [2.7, 0.22, 0.17, s * 0.82]], G.beak, 6), ...talons(2.7, 0.08, s * 0.82, 1.1),
      // the folded wing: long feathers below, shorter ones over them, and the bend of the wing in front
      ...[0, 1, 2, 3, 4].map((i) => tube([[1.1, 1.85 + i * 0.2, 0.2, s * (1.08 - i * 0.03), 0.3], [-1.6, 1.45 + i * 0.27, 0.26, s * (1.12 - i * 0.05), 0.25], [-3.3 - i * 0.22, 1.35 + i * 0.32, 0.17, s * (0.8 - i * 0.05), 0.3], [-3.8 - i * 0.24, 1.35 + i * 0.35, 0.02, s * (0.68 - i * 0.05)]], i % 2 ? G.dark : '#5f412b', 5)),
      ...[0, 1, 2, 3].map((i) => tube([[1.45, 2.0 + i * 0.24, 0.15, s * (1.14 - i * 0.03), 0.3], [0.7, 1.84 + i * 0.27, 0.25, s * (1.27 - i * 0.04), 0.3], [-0.6, 1.72 + i * 0.29, 0.25, s * (1.26 - i * 0.05), 0.25], [-1.7 - i * 0.12, 1.65 + i * 0.32, 0.03, s * (1.2 - i * 0.05), 0.4]], i % 2 ? G.mid : G.brown, 5)),
      tube([[1.2, 1.6, 0.3, s * 1.06], [1.42, 2.3, 0.46, s * 1.12], [1.0, 2.88, 0.44, s * 1.06], [0.1, 2.98, 0.26, s * 1.0], [-1, 2.78, 0.05, s * 0.95]], G.light, 7, 0.75),
    ]),
  ],
});

/** In the air, without its wings. */
export const flyingGriffin = (): Part[] => [
  tube([[-2.9, 0.05, 0.4], [-2.3, 0.1, 0.92], [-1.1, 0, 0.8], [0.4, 0, 1.0], [1.5, 0.1, 1.05], [2.1, 0.25, 0.7]], G.fur, 9, 0.85), tube([[-1.9, -0.45, 0.4], [-0.6, -0.5, 0.5], [0.9, -0.5, 0.62]], G.light, 6),
  ...moved(griffinHead().map((q) => { for (let i = 0; i < q.pos.length; i += 3) { const x = q.pos[i], y = q.pos[i + 1], k = -0.75 * Math.min(1, Math.max(0, (y + 0.4) / 1.6)); q.pos[i] = x * Math.cos(k) - y * Math.sin(k); q.pos[i + 1] = x * Math.sin(k) + y * Math.cos(k); } return q; }), 1.9, 0.35, 0),
  tube([[-2.8, 0.05, 0.2], [-3.9, -0.15, 0.13], [-5, 0.15, 0.11], [-5.8, 0.5, 0.1]], G.fur, 5), ...tuft(-6.2, 0.6, 0, 0),
  ...both((s) => [
    tube([[1.2, -0.35, 0.45, s * 0.55], [1.5, -1.05, 0.3, s * 0.6]], G.mid, 6), tube([[1.45, -0.95, 0.17, s * 0.6], [0.8, -1.3, 0.14, s * 0.6]], G.beak, 5), ...talons(0.75, -1.45, s * 0.6, -0.8),
    ball(0.8, G.fur, [-2.15, -0.1, s * 0.5], [1.15, 0.95, 0.65], 1), tube([[-2.3, -0.35, 0.45, s * 0.6], [-3.3, -0.65, 0.26, s * 0.6], [-4.2, -0.55, 0.2, s * 0.6], [-4.6, -0.6, 0.2, s * 0.6]], G.fur, 6),
  ]),
];
/** Where its wings begin, and one of them from there outwards: 14 m from tip to tip. */
export const GRIFFIN_SHOULDER: Triple = [0, 0.55, 0.4];
export const griffinWing = (): Part[] => moved([
  wing(1, [[0.4, 1.6, -0.9, 0.55], [2.6, 2.1, -0.9, 1.15], [4.5, 1.7, -0.7, 1.5]], G.brown), wing(1, [[0.45, 1.62, 0.5, 0.63], [2.6, 2.15, 0.95, 1.23], [4.5, 1.75, 0.8, 1.58]], G.light), wing(1, [[0.45, 0.6, -0.25, 0.6], [2.6, 1.05, 0.05, 1.2], [4.5, 0.9, 0.1, 1.55]], G.mid),
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const z = 0.4 + i * 0.58, y = z < 2.6 ? 0.55 + (z - 0.4) * 0.27 : 1.15 + (z - 2.6) * 0.18; return wing(1, [[z, -0.6, -1.75, y - 0.03], [z + 0.44, -0.6, -1.9 + i * 0.04, y + 0.08], [z + 0.62, -0.6, -1.45, y + 0.12]], i % 2 ? G.dark : '#553a26'); }),
  ...[0, 1, 2, 3, 4, 5].map((i) => wing(1, [[4.4 - (i > 3 ? 0.15 : 0), 1.72 - i * 0.42, 1.28 - i * 0.42, 1.5], [7 - i * i * 0.075, 1.2 - i * 0.62, 0.95 - i * 0.62, 2.15 - i * 0.06]], i % 2 ? '#553a26' : G.dark)),
], 0, -GRIFFIN_SHOULDER[1], -GRIFFIN_SHOULDER[2]);
