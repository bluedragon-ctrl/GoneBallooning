import * as THREE from 'three';
import type { Species } from '../../data/animals';
import { COATS, type Palette } from '../../data/coats';
import { moved, part, type Part, type Ring, type Triple } from '../geometry';
import { ball, both, EYE, fourLegs, tube, wing, type Shape } from './parts';

/** What else tells animals of one model apart; see Species. */
type Traits = Pick<Species, 'antlers' | 'marked'>;

/** Neck and head are drawn a little shorter than they are written. */
export function deer({ coat, belly, antlers: bone, spots, nose, hooves }: Palette<'deer'>, { antlers, marked }: Traits = {}): Shape {
  return {
    body: [
      tube([[-0.98, 1.4, 0.1], [-0.84, 1.42, 0.33], [-0.4, 1.4, 0.37], [0.15, 1.36, 0.36], [0.6, 1.42, 0.4], [0.92, 1.5, 0.2]], coat, 7, 0.82),
      tube([[-0.6, 1.12, 0.1], [-0.1, 1.06, 0.16], [0.45, 1.09, 0.14]], belly, 5),
      part(new THREE.ConeGeometry(0.13, 0.42, 4), belly, { at: [-1.05, 1.36, 0], rot: [0, 0, 2.6] }),
      ball(0.25, belly, [-0.86, 1.3, 0], [1, 1, 0.85]),
      ...(marked ? Array.from({ length: 10 }, (_, i) => part(new THREE.OctahedronGeometry(0.055), spots, { at: [-0.65 + (i >> 1) * 0.27, 1.56 + (i % 4 > 1 ? 0.05 : 0), i % 2 ? 0.23 : -0.23] })) : []),
    ],
    moves: { eat: -1.9, bound: 0.37 },
    neckAt: [0.72, 1.48, 0],
    tall: 0.9,
    neck: [
      tube([[-0.12, -0.12, 0.3], [0.17, 0.3, 0.21], [0.36, 0.8, 0.15], [0.4, 0.95, 0.1]], coat, 6, 0.8),
      tube([[0.1, -0.1, 0.13], [0.27, 0.3, 0.09], [0.4, 0.66, 0.06]], belly, 5),
      tube([[0.24, 0.92, 0.1], [0.4, 0.95, 0.17], [0.66, 0.88, 0.135], [0.95, 0.76, 0.075]], coat, 6, 0.85),
      ball(0.07, nose, [0.98, 0.77, 0]),
      ...both((z) => [
        part(new THREE.ConeGeometry(0.09, 0.36, 4), coat, { at: [0.26, 1.09, z * 0.26], rot: [z * 1.05, 0, 0.3] }), ball(0.036, EYE, [0.56, 0.97, z * 0.125]),
        ...(antlers ? [
          tube([[0.36, 1.06, 0.045, z * 0.08], [0.2, 1.4, 0.042, z * 0.3], [0.26, 1.76, 0.034, z * 0.5], [0.5, 2.0, 0.015, z * 0.46]], bone, 4),
          tube([[0.2, 1.38, 0.034, z * 0.29], [0.46, 1.62, 0.012, z * 0.33]], bone, 4), tube([[0.24, 1.7, 0.03, z * 0.47], [0.02, 1.98, 0.012, z * 0.6]], bone, 4),
        ] : []),
      ]),
    ],
    legs: fourLegs(1.24, [0.58, 0.17], [-0.66, 0.17]),
    leg: (back) => [
      tube(back ? [[-0.02, 0.12, 0.2], [0.06, -0.3, 0.12], [-0.13, -0.66, 0.06], [-0.04, -1.12, 0.05]] : [[0, 0.08, 0.15], [0.03, -0.34, 0.085], [0, -0.62, 0.06], [0, -1.12, 0.048]], coat, 5),
      part(new THREE.CylinderGeometry(0.055, 0.08, 0.13, 5), hooves, { at: [back ? -0.02 : 0.02, -1.17, 0] }),
    ],
  };
}

export function horse({ coat, mane, socks, blaze, hooves }: Palette<'horse'>, { marked }: Traits = {}): Shape {
  const leg = (back: boolean) => [
    tube(back ? [[-0.02, 0.18, 0.27], [0.08, -0.35, 0.15], [-0.12, -0.72, 0.085], [-0.04, -1.28, 0.065]] : [[0, 0.12, 0.2], [0.03, -0.38, 0.115], [0, -0.72, 0.08], [0, -1.28, 0.06]], coat, 5),
    ...(marked ? [tube([[back ? -0.08 : 0, -0.95, 0.085], [back ? -0.04 : 0, -1.3, 0.075]], socks, 5)] : []),
    part(new THREE.CylinderGeometry(0.075, 0.115, 0.16, 6), hooves, { at: [back ? -0.02 : 0.02, -1.36, 0] }),
  ];
  return {
    body: [
      tube([[-1.12, 1.68, 0.14], [-0.98, 1.68, 0.41], [-0.5, 1.64, 0.46], [0.1, 1.58, 0.44], [0.62, 1.62, 0.48], [0.98, 1.72, 0.27]], coat, 7, 0.82),
      tube([[-1.05, 1.86, 0.08], [-1.3, 1.68, 0.14], [-1.38, 1.15, 0.15], [-1.3, 0.6, 0.03]], mane, 5),
    ],
    moves: { eat: -1.38, bound: 0.3 },
    neckAt: [0.78, 1.74, 0],
    neck: [
      tube([[-0.18, -0.14, 0.4], [0.2, 0.38, 0.28], [0.45, 0.82, 0.2], [0.54, 1.02, 0.13]], coat, 6, 0.72),
      tube([[0.4, 1.04, 0.14], [0.6, 1.0, 0.22], [0.88, 0.76, 0.165], [1.16, 0.5, 0.115], [1.26, 0.42, 0.08]], coat, 6, 0.8),
      tube([[-0.36, 0.2, 0.1], [-0.02, 0.62, 0.17], [0.24, 1.0, 0.16], [0.48, 1.24, 0.08], [0.72, 1.1, 0.03]], mane, 5, 0.5),
      ...(marked ? [tube([[0.74, 1.05, 0.05], [1.0, 0.81, 0.055], [1.22, 0.58, 0.04]], blaze, 4, 0.8)] : []),
      ...both((z) => [
        part(new THREE.ConeGeometry(0.07, 0.26, 4), coat, { at: [0.45, 1.3, z * 0.11], rot: [z * 0.15, 0, 0.1] }),
        ball(0.042, EYE, [0.72, 0.97, z * 0.155]), ball(0.025, EYE, [1.24, 0.47, z * 0.06]),
      ]),
    ],
    leg, legs: fourLegs(1.44, [0.64, 0.2], [-0.76, 0.2]),
  };
}

export const sheep = ({ fleece, face, eyes }: Palette<'sheep'>): Shape => ({
  body: [
    ball(0.52, fleece, [-0.02, 0.86, 0], [1.3, 0.88, 0.95], 1, 0.06),
    ...([[-0.42, 1.0, 0.2], [-0.4, 0.98, -0.22], [0, 1.1, 0.2], [0.02, 1.1, -0.18], [0.42, 1.0, 0.16], [0.4, 1.02, -0.18], [0.1, 0.8, 0.36], [-0.3, 0.76, 0.34], [0.1, 0.8, -0.36], [-0.3, 0.76, -0.34]] as Triple[]).map((p) => ball(0.27, fleece, p, undefined, 0, 0.03)),
    ball(0.13, fleece, [-0.74, 0.86, 0]),
  ],
  moves: { eat: -1.05, bound: 0.15 },
  neckAt: [0.58, 1.02, 0],
  neck: [
    tube([[-0.1, -0.05, 0.2], [0.12, 0.12, 0.17]], fleece), tube([[0.05, 0.16, 0.14], [0.2, 0.18, 0.17], [0.42, 0.04, 0.12], [0.54, -0.04, 0.075]], face, 6, 0.85),
    ball(0.17, fleece, [0.08, 0.3, 0]),
    ...both((z) => [part(new THREE.ConeGeometry(0.065, 0.26, 4), face, { at: [0.12, 0.2, z * 0.25], rot: [z * 1.9, 0, 0] }), ball(0.028, eyes, [0.3, 0.19, z * 0.12])]),
  ],
  leg: () => [tube([[0, 0, 0.085], [0, -0.55, 0.06]], face, 5)],
  legs: fourLegs(0.55, [0.36, 0.2], [-0.4, 0.2], true),
});

export const boar = ({ coat, bristles, stripes, tail, ears, legs, snout, tusks, hooves }: Palette<'boar'>, { marked: piglet }: Traits = {}): Shape => ({
  body: [
    tube([[-0.92, 0.88, 0.1], [-0.78, 0.86, 0.32], [-0.3, 0.92, 0.41], [0.25, 0.98, 0.47], [0.62, 0.96, 0.4], [0.8, 0.92, 0.25]], coat, 7, 0.76),
    tube([[-0.98, 0.95, 0.03], [-1.12, 0.72, 0.025], [-1.1, 0.55, 0.04]], tail, 4),
    ...(piglet
      ? both((z) => [0.2, 0.34].map((y, i) => tube([[-0.7, 0.92 + y * 0.55, 0.035, z * (0.23 - i * 0.09)], [0, 1.05 + y * 0.72, 0.045, z * (0.27 - i * 0.12)], [0.6, 1.0 + y * 0.7, 0.035, z * (0.23 - i * 0.09)]], stripes, 4)))
      : Array.from({ length: 9 }, (_, i) => part(new THREE.ConeGeometry(0.09, 0.3, 4), bristles, { at: [-0.55 + i * 0.15, 1.36 + Math.sin(i * 0.36) * 0.12 - (i < 2 ? 0.04 : 0), 0], rot: [0, 0, 0.55], scale: [1, 1, 0.6] }))),
  ],
  moves: { eat: -0.45, bound: 0.16 },
  neckAt: [0.7, 0.92, 0],
  neck: [
    tube([[-0.12, 0, 0.36], [0.16, -0.02, 0.29], [0.42, -0.14, 0.18], [0.7, -0.28, 0.115], [0.76, -0.3, 0.115]], coat, 7, 0.8),
    part(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 7), snout, { rot: [0, 0, Math.PI / 2 - 0.3], at: [0.79, -0.31, 0] }),
    ...both((z) => [
      part(new THREE.ConeGeometry(0.11, 0.28, 4), ears, { at: [0.08, 0.32, z * 0.18], rot: [z * 0.35, 0, 0.15] }),
      ball(0.03, EYE, [0.34, 0.02, z * 0.165]),
      ...(piglet ? [] : [tube([[0.56, -0.32, 0.045, z * 0.1], [0.64, -0.26, 0.04, z * 0.19], [0.62, -0.08, 0.008, z * 0.22]], tusks, 4)]),
    ]),
  ],
  legs: fourLegs(0.66, [0.42, 0.2], [-0.56, 0.18]),
  leg: (b) => [tube([[0, 0.1, b ? 0.2 : 0.17], [b ? -0.06 : 0, -0.28, 0.085], [0, -0.58, 0.06]], piglet ? coat : legs, 5), part(new THREE.CylinderGeometry(0.05, 0.075, 0.1, 5), hooves, { at: [0.02, -0.61, 0] })],
});

/** Long legs, a hump and a hanging nose; bulls carry antlers like shovels. Its back is 2.4 m high, the hump 2.75 m. */
export function moose({ coat, dark, legs, antlers: bone, hooves }: Palette<'moose'>, { antlers, marked: calf }: Traits = {}): Shape {
  return {
    body: [
      tube([[-1.3, 1.95, 0.1], [-1.14, 1.95, 0.4], [-0.5, 1.9, 0.5], [0.15, 1.9, 0.54], [0.7, 2.02, 0.6], [1.08, 2.06, 0.34]], coat, 8, 0.78),
      tube([[-0.75, 2.2, 0.1], [-0.1, 2.28, 0.26], [0.45, 2.42, 0.34], [0.85, 2.36, 0.3], [1.2, 2.3, 0.12]], coat, 7, 0.72), ball(0.13, dark, [-1.32, 2.0, 0], [0.8, 1.3, 0.8]),
    ],
    moves: { eat: -1, bound: 0.3 },
    neckAt: [0.9, 2.15, 0],
    neck: [
      tube([[-0.2, -0.1, 0.48], [0.3, 0.1, 0.34], [0.66, 0.27, 0.25]], coat, 7, 0.75),
      tube([[0.5, 0.36, 0.16], [0.74, 0.36, 0.25], [1.08, 0.12, 0.19], [1.38, -0.12, 0.19]], coat, 7, 0.82), tube([[1.3, -0.06, 0.19], [1.55, -0.25, 0.23], [1.68, -0.42, 0.15]], dark, 7, 0.82),
      ...(calf ? [] : [part(new THREE.ConeGeometry(0.13, 0.55, 5), dark, { rot: [Math.PI, 0, 0], at: [0.78, -0.12, 0], scale: [1, 1, 0.6] })]),
      ...both((s) => [
        part(new THREE.ConeGeometry(0.11, 0.42, 4), coat, { rot: [s * 1.0, 0, 0.25], at: [0.52, 0.66, s * 0.24] }), ball(0.042, EYE, [0.92, 0.36, s * 0.175]), ball(0.035, EYE, [1.66, -0.27, s * 0.13]),
        ...(antlers ? [
          tube([[0.68, 0.55, 0.075, s * 0.1], [0.66, 0.66, 0.07, s * 0.55]], bone, 5),
          wing(s, [[0.48, 0.76, 0.56, 0.64], [0.8, 1.1, 0.24, 0.78], [1.25, 1.06, 0.02, 1.04], [1.5, 0.72, 0.14, 1.26]], bone),
          ...([[1.06, 0.76, 0.75, 0.4, 0.1], [1.1, 0.88, 1.0, 0.36, 0.22], [1.02, 1.04, 1.25, 0.26, 0.36], [0.7, 1.24, 1.48, 0.1, 0.42], [0.42, 1.25, 1.5, -0.04, 0.42], [0.14, 1.22, 1.46, -0.18, 0.36], [0.06, 1.02, 1.22, -0.26, 0.26]] as const).map(([x, y, z, dx, dy]) => tube([[x - dx * 0.3, y - dy * 0.2, 0.06, s * (z - 0.06)], [x + dx, y + dy, 0.012, s * (z + 0.1)]], bone, 4)),
        ] : []),
      ]),
    ],
    legs: fourLegs(1.72, [0.66, 0.24], [-0.92, 0.22]),
    leg: (back) => [
      tube(back ? [[-0.02, 0.2, 0.3], [0.08, -0.35, 0.17], [-0.14, -0.85, 0.09]] : [[0, 0.15, 0.24], [0.03, -0.45, 0.14], [0, -0.85, 0.09]], coat, 6),
      tube([[back ? -0.14 : 0, -0.8, 0.095], [back ? -0.05 : 0, -1.6, 0.07]], legs, 5), part(new THREE.CylinderGeometry(0.075, 0.12, 0.16, 5), hooves, { at: [0.02, -1.64, 0] }),
    ],
  };
}

/* The Heath. */

/** Small, round and shaggy, with a mane down to its shoulders. Its back is 1.55 m high. */
export const pony = ({ coat, mane, light, nose, hooves }: Palette<'pony'>): Shape => ({
  body: [
    tube([[-1.02, 1.12, 0.14], [-0.9, 1.13, 0.4], [-0.45, 1.06, 0.48], [0.1, 1.02, 0.48], [0.56, 1.1, 0.46], [0.88, 1.18, 0.27]], coat, 8, 0.88),
    tube([[-0.96, 1.36, 0.1], [-1.2, 1.2, 0.19], [-1.3, 0.74, 0.22], [-1.24, 0.16, 0.05]], mane, 6), tube([[-1.02, 1.28, 0.07], [-1.38, 0.9, 0.12], [-1.44, 0.4, 0.02]], light, 4),
  ],
  moves: { eat: -1.25, bound: 0.28 },
  neckAt: [0.7, 1.2, 0],
  neck: [
    tube([[-0.2, -0.12, 0.42], [0.18, 0.28, 0.31], [0.4, 0.62, 0.23], [0.48, 0.8, 0.14]], coat, 7, 0.75),
    tube([[0.32, 0.82, 0.15], [0.52, 0.79, 0.23], [0.78, 0.57, 0.17], [1.0, 0.36, 0.135]], coat, 7, 0.82), tube([[0.94, 0.42, 0.145], [1.08, 0.28, 0.12], [1.13, 0.22, 0.07]], nose, 6, 0.85),
    tube([[-0.4, 0.2, 0.09], [-0.04, 0.56, 0.17], [0.2, 0.88, 0.16], [0.42, 1.06, 0.1], [0.58, 1.0, 0.04]], mane, 5, 0.6), tube([[0.4, 1.05, 0.09], [0.64, 0.94, 0.09], [0.84, 0.68, 0.02]], mane, 5),
    ...both((s) => [
      ...[0, 1, 2, 3].map((i) => tube([[-0.24 + i * 0.17, 0.44 + i * 0.16, 0.1, s * 0.1], [-0.2 + i * 0.17, 0.16 + i * 0.16, 0.12, s * (0.33 - i * 0.03)], [-0.2 + i * 0.15, -0.16 + i * 0.13, 0.02, s * (0.4 - i * 0.04)]], i % 2 ? light : mane, 4)),
      part(new THREE.ConeGeometry(0.075, 0.24, 4), coat, { at: [0.37, 1.1, s * 0.13], rot: [s * 0.25, 0, 0.1] }), ball(0.042, EYE, [0.66, 0.77, s * 0.165]),
    ]),
  ],
  legs: fourLegs(0.92, [0.56, 0.22], [-0.68, 0.22]),
  leg: (back) => [
    tube(back ? [[-0.02, 0.16, 0.27], [0.06, -0.24, 0.16], [-0.08, -0.46, 0.1], [-0.02, -0.72, 0.09]] : [[0, 0.1, 0.22], [0.02, -0.25, 0.135], [0, -0.46, 0.1], [0, -0.72, 0.09]], coat, 6),
    tube([[back ? -0.06 : -0.01, -0.54, 0.09], [-0.02, -0.82, 0.16]], light, 6), part(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 6), hooves, { at: [0.03, -0.86, 0] }),
  ],
});

/** Long-haired cattle with wide horns and a fringe over the eyes. Its back is 1.95 m high. */
export const cattle = ({ coat, dark, light, nose, horns, tips, hooves }: Palette<'cattle'>, { marked: calf }: Traits = {}): Shape => ({
  body: [
    tube([[-1.3, 1.42, 0.2], [-1.16, 1.42, 0.52], [-0.5, 1.34, 0.62], [0.3, 1.34, 0.64], [0.82, 1.44, 0.6], [1.12, 1.46, 0.36]], coat, 8, 0.86), tube([[-1.0, 1.84, 0.08], [-0.2, 1.84, 0.16], [0.7, 1.93, 0.17], [1.1, 1.8, 0.1]], light, 5, 1.2),
    ...both((s) => Array.from({ length: 9 }, (_, i) => part(new THREE.ConeGeometry(0.2, 0.8 + (i % 2) * 0.16, 4), i % 3 === 1 ? light : i % 2 ? dark : coat, { rot: [Math.PI + s * 0.12, 0, 0.08], scale: [1, 1, 0.55], at: [-1.08 + i * 0.26, 0.92 - (i % 2) * 0.05, s * 0.44] }))),
    tube([[-1.3, 1.62, 0.06], [-1.44, 1.2, 0.05], [-1.42, 0.8, 0.06]], coat, 4), tube([[-1.42, 0.85, 0.06], [-1.45, 0.55, 0.14], [-1.42, 0.25, 0.02]], dark, 5),
  ],
  moves: { eat: -0.75, bound: 0.15 },
  neckAt: [1.0, 1.5, 0],
  neck: [
    tube([[-0.25, -0.06, 0.54], [0.2, 0.04, 0.46], [0.46, 0.08, 0.3]], coat, 8, 0.82), ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(0.16, 0.62, 4), i % 2 ? light : dark, { rot: [Math.PI, 0, 0], at: [0.02 + i * 0.18, -0.5 + i * 0.07, 0] })),
    tube([[0.32, 0.2, 0.24], [0.56, 0.16, 0.31], [0.86, -0.08, 0.24], [1.08, -0.3, 0.2]], coat, 7, 0.9), tube([[1.02, -0.26, 0.21], [1.16, -0.38, 0.2], [1.2, -0.42, 0.12]], nose, 7, 0.95),
    ...[-2, -1, 0, 1, 2].map((i) => tube([[0.5, 0.44, 0.1, i * 0.1], [0.76, 0.26, 0.1, i * 0.13], [0.92 - Math.abs(i) * 0.05, -0.1, 0.015, i * 0.14]], i % 2 ? light : coat, 4)),
    ...both((s) => [
      part(new THREE.ConeGeometry(0.13, 0.5, 4), dark, { rot: [s * 1.85, 0, 0], scale: [0.6, 1, 1], at: [0.42, 0.18, s * 0.46] }), ball(0.035, EYE, [1.19, -0.33, s * 0.1]),
      ...(calf ? [] : [tube([[0.5, 0.36, 0.1, s * 0.18], [0.5, 0.38, 0.095, s * 0.62], [0.6, 0.52, 0.075, s * 1.02], [0.66, 0.76, 0.05, s * 1.2]], horns, 6), tube([[0.655, 0.74, 0.052, s * 1.19], [0.68, 1.04, 0.01, s * 1.24]], tips, 5)]),
    ]),
  ],
  legs: fourLegs(0.95, [0.74, 0.3], [-0.92, 0.3]),
  leg: (back) => [tube([[0, 0.2, 0.3], [back ? 0.05 : 0, -0.25, 0.2], [back ? -0.05 : 0, -0.5, 0.14], [0, -0.78, 0.17]], back ? coat : dark, 6), part(new THREE.CylinderGeometry(0.12, 0.15, 0.15, 6), hooves, { at: [0.03, -0.87, 0] })],
});


const NIGHT = '#1f1d29', SMOKE = '#383a52', MIST = '#565b7c';
/** Hair like smoke that trails off into the air behind it. */
const wisps = (n: number, from: (k: number) => Triple, long: number) => Array.from({ length: n }, (_, i) => {
  const [x, y, z] = from(i / (n - 1)), s = i % 2 ? 1 : -1, l = long * (0.75 + (i % 3) * 0.22);
  return tube([[x, y, 0.1, z], [x - l * 0.4, y + 0.1 + (i % 3) * 0.05, 0.1, z + s * 0.1], [x - l * 0.75, y - 0.02, 0.065, z + s * 0.2], [x - l, y + 0.14, 0.008, z + s * 0.16]], [SMOKE, MIST, NIGHT][i % 3], 4);
});
/** The pooka: a horse black as peat with golden eyes, a head taller than the ponies it stands among. */
export const pooka = (): Shape => {
  const at: Triple = [0.74, 1.74, 0], head = (parts: Part[]) => moved(parts, -at[0], -at[1], -at[2]);
  return {
    body: [
      tube([[-1.12, 1.6, 0.12], [-0.98, 1.62, 0.38], [-0.5, 1.58, 0.38], [0.1, 1.54, 0.42], [0.62, 1.62, 0.45], [0.98, 1.74, 0.25]], NIGHT, 8, 0.8), ...wisps(8, (k) => [-1.02 - k * 0.1, 1.86 - k * 0.3, 0], 1.7),
    ],
    moves: { eat: -1.3, bound: 0.34 },
    neckAt: at,
    neck: head([
      tube([[0.6, 1.6, 0.4], [1.0, 2.1, 0.28], [1.3, 2.56, 0.2], [1.4, 2.76, 0.13]], NIGHT, 7, 0.72), tube([[1.24, 2.78, 0.13], [1.44, 2.76, 0.2], [1.74, 2.5, 0.145], [2.02, 2.22, 0.1], [2.1, 2.14, 0.07]], NIGHT, 7, 0.8),
      ...wisps(11, (k) => [0.72 + k * 0.72, 2.12 + k * 0.85, 0], 1.05), tube([[1.36, 2.98, 0.07], [1.56, 2.86, 0.07], [1.72, 2.6, 0.015]], SMOKE, 4),
      ...both((s) => [part(new THREE.ConeGeometry(0.065, 0.32, 4), NIGHT, { rot: [s * 0.15, 0, 0.15], at: [1.28, 3.05, s * 0.11] })]),
    ]),
    headGlow: head(both((s) => [ball(0.062, '#ffc540', [1.6, 2.72, s * 0.135], [1.3, 0.8, 0.8], 1)])),
    legs: fourLegs(1.44, [0.62, 0.2], [-0.8, 0.2]),
    leg: (back) => [
      tube(back ? [[0, 0.16, 0.26], [0.1, -0.39, 0.14], [-0.12, -0.76, 0.075], [-0.04, -1.32, 0.06]] : [[0, 0.06, 0.19], [0.03, -0.42, 0.11], [0, -0.76, 0.075], [0, -1.32, 0.055]], NIGHT, 6),
      tube([[0.02, -1.12, 0.06], [-0.18, -1.2, 0.09], [-0.42, -1.1, 0.01]], MIST, 4), part(new THREE.CylinderGeometry(0.075, 0.115, 0.16, 6), '#3a3542', { at: [0, -1.36, 0] }),
    ],
  };
};

/** A pale horse with mane, tail and fetlocks like drifting cloud. Very rarely it leads a wild herd at dawn. */
export function windHorse(): Shape {
  const s = horse({ ...COATS.horse, coat: '#dfe5ec', mane: '#f7fafd' }), C = ['#ffffff', '#eaf2fa', '#d3e3f2'];
  const plume = (x: number, y: number, z: number, long: number, i: number) => tube([[x + 0.1, y, 0.05, z], [x - long * 0.3, y + 0.16, 0.14, z * 1.4], [x - long * 0.68, y + 0.08 + (i % 2) * 0.14, 0.1, z * 1.8 + 0.06], [x - long, y + 0.24 + (i % 3) * 0.1, 0.01, z * 2]], C[i % 3], 4);
  return {
    ...s,
    body: [...s.body, ...Array.from({ length: 6 }, (_, i) => plume(-1.05, 1.8 - i * 0.09, (i % 3 - 1) * 0.07, 1.5 + (i % 3) * 0.35, i))],
    neck: [...s.neck!, ...Array.from({ length: 9 }, (_, i) => { const k = i / 8; return plume(-0.22 + 0.62 * k, 0.25 + 0.95 * k, (i % 3 - 1) * 0.07, 0.75 + (i % 4) * 0.2, i); })],
    leg: (back) => [...s.leg!(back), ...[0, 2].map((i) => tube([[0, -1.12, 0.09, (i - 1) * 0.05], [-0.22, -1.1 + i * 0.05, 0.07, (i - 1) * 0.09], [-0.45, -1.0 + i * 0.06, 0.01, (i - 1) * 0.1]], C[i], 4))],
  };
}

/* The Snowfield. */

/** A woolly mammoth: domed head, high shoulders, a back that falls to the rear, and hair down to its knees. The bull's shoulder is 4.7 m high. */
export function mammoth({ coat, dark, light, skin, tusks, nails }: Palette<'mammoth'>, { antlers: bull, marked: calf }: Traits = {}): Shape {
  /** A lock of hair that hangs from y. */
  const lock = (x: number, y: number, z: number, r: number, long: number, c: string, out = 0) => part(new THREE.ConeGeometry(r, long, 4), c, { rot: [Math.PI + out, 0, 0.06], scale: [1, 1, 0.5], at: [x, y - long / 2, z] });
  // from the root out, down, and up again to points that turn inwards
  const curve: Ring[] = bull
    ? [[1.4, -0.4, 0.19, 0.4], [1.8, -1.2, 0.19, 0.68], [2.6, -1.85, 0.175, 1.08], [3.55, -1.85, 0.15, 1.36], [4.3, -1.2, 0.115, 1.34], [4.55, -0.35, 0.075, 1.02], [4.35, 0.25, 0.015, 0.68]]
    : [[1.4, -0.4, 0.13, 0.4], [1.75, -1.1, 0.13, 0.62], [2.4, -1.55, 0.11, 0.86], [3.1, -1.4, 0.08, 0.92], [3.5, -0.8, 0.015, 0.76]];
  return {
    body: [
      tube([[-2.5, 2.55, 0.3], [-2.25, 2.7, 0.95], [-1.3, 2.95, 1.32], [-0.2, 3.1, 1.42], [0.8, 3.25, 1.48], [1.5, 3.4, 1.12], [1.9, 3.5, 0.6]], coat, 9, 0.84),
      tube([[-1.7, 3.55, 0.3], [-0.6, 3.75, 0.72], [0.3, 4.0, 0.84], [1.05, 4.15, 0.84], [1.7, 4.1, 0.4]], light, 8, 1.05),
      ...both((s) => [
        ...Array.from({ length: 11 }, (_, i) => lock(-2.1 + i * 0.37, 2.75 + i * 0.03, s * (i ? 0.98 : 0.75), 0.46, 1.75 + (i % 3) * 0.2, i % 2 ? dark : coat, s * 0.06)),
        ...Array.from({ length: 8 }, (_, i) => lock(-1.7 + i * 0.42, 3.7 + i * 0.07, s * 0.98, 0.5, 1.5 + (i % 2) * 0.3, [light, coat, coat][i % 3], -s * 0.2)),
      ]),
      tube([[-2.45, 2.95, 0.13], [-2.75, 2.4, 0.1], [-2.75, 1.7, 0.09]], coat, 5), tube([[-2.75, 1.8, 0.09], [-2.78, 1.4, 0.18], [-2.75, 0.95, 0.02]], dark, 5),
    ],
    moves: { eat: -0.16, bound: 0.1 },
    neckAt: [1.5, 3.6, 0],
    neck: [
      tube([[-0.5, -0.25, 1.05], [0.35, 0.2, 0.95], [0.8, 0.35, 0.6]], coat, 8, 0.85),
      // the head, and the trunk that goes on from it
      tube([[0.62, 1.72, 0.18], [0.7, 1.45, 0.55], [0.85, 0.8, 0.78], [1.15, 0.1, 0.68], [1.45, -0.45, 0.45]], coat, 8, 0.92),
      tube([[1.4, -0.25, 0.46], [1.68, -0.95, 0.34], [1.74, -1.7, 0.25], [1.78, -2.4, 0.18], [2.0, -2.85, 0.13], [2.32, -2.85, 0.07]], skin, 7),
      tube([[0.0, 0.75, 0.3], [0.35, 1.2, 0.5], [0.72, 1.62, 0.42], [0.98, 1.62, 0.12]], dark, 7),
      ...[-1, 0, 1].map((i) => tube([[0.75, 1.75 - Math.abs(i) * 0.1, 0.14, i * 0.2], [1.25, 1.25, 0.15, i * 0.3], [1.5, 0.72, 0.02, i * 0.32]], i ? dark : light, 4)),
      ...both((s) => [
        tube([[0.5, 0.95, 0.12, s * 0.72], [0.34, 0.72, 0.27, s * 0.92], [0.28, 0.35, 0.2, s * 0.98], [0.3, 0.1, 0.02, s * 0.94]], dark, 5), ball(0.075, EYE, [1.42, 0.32, s * 0.5]),
        lock(0.3, -0.1, s * 0.62, 0.36, 1.35, dark, s * 0.05), lock(0.75, -0.15, s * 0.55, 0.32, 1.1, coat, s * 0.05),
        ...(calf ? [] : [tube(curve.map(([x, y, r, z = 0]): Ring => [x, y, r, s * z]), tusks, 6)]),
      ]),
    ],
    legs: fourLegs(2.15, [1.05, 0.66], [-1.5, 0.6]),
    leg: (back) => [
      tube([[0, 0.5, 0.66], [back ? 0.1 : 0, -0.7, 0.52], [0, -1.6, 0.42], [0, -2.15, 0.5]], back ? coat : dark, 7),
      ...[-0.7, 0, 0.7].map((a) => ball(0.13, nails, [Math.cos(a) * 0.44, -2.05, Math.sin(a) * 0.44], [0.7, 0.8, 1])),
    ],
  };
}

/** A musk ox: the long-haired cattle with a hump, a longer coat, a pale saddle, and horns that lie over its brow and hang down beside its face. */
export function muskOx(colors: Palette<'muskOx'>, { marked: calf }: Traits = {}): Shape {
  const s = cattle(colors, { marked: true }), { coat, dark, light, horns, tips } = colors;
  s.body.push(
    tube([[-0.1, 1.72, 0.2], [0.55, 1.8, 0.44], [0.98, 1.72, 0.42], [1.2, 1.6, 0.2]], coat, 7, 1), tube([[-0.75, 1.93, 0.06], [-0.4, 1.93, 0.17], [0.0, 1.95, 0.06]], light, 6, 2.2),
    ...both((z) => Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(0.24, 1.15, 4), i % 2 ? dark : coat, { rot: [Math.PI + z * 0.05, 0, 0.05], scale: [1, 1, 0.5], at: [-1.05 + i * 0.3, 0.86, z * 0.52] }))),
  );
  s.moves = { eat: -0.7, bound: 0.15 };
  if (!calf) s.neck!.push(...both((z) => [
    tube([[0.6, 0.47, 0.1, z * 0.03], [0.6, 0.46, 0.15, z * 0.18], [0.62, 0.26, 0.11, z * 0.46], [0.68, -0.08, 0.085, z * 0.62]], horns, 6),
    tube([[0.67, -0.03, 0.09, z * 0.61], [0.82, -0.27, 0.07, z * 0.74], [1.08, -0.24, 0.045, z * 0.86], [1.24, 0.02, 0.01, z * 0.92]], tips, 5),
  ]));
  return s;
}

/* The Mountains. */

const hoofedLeg = (c: string, low: string, hoof: string, thick = 1) => (back: boolean): Part[] => [
  tube(back ? [[-0.03, 0.14, 0.23 * thick], [0.07, -0.26, 0.13 * thick], [-0.1, -0.52, 0.07 * thick]] : [[0, 0.1, 0.17 * thick], [0.02, -0.28, 0.1 * thick], [0, -0.52, 0.068 * thick]], c, 5),
  tube([[back ? -0.1 : 0, -0.48, 0.07 * thick], [back ? -0.03 : 0, -0.9, 0.055 * thick]], low, 5),
  part(new THREE.CylinderGeometry(0.06 * thick, 0.09 * thick, 0.13, 5), hoof, { at: [back ? -0.01 : 0.02, -0.95, 0] }),
];

/** Chamois, back at 1.35 m: light and long-legged, with a striped face and short horns that hook backwards. */
export function chamois({ coat, belly, dark, face, horns }: Palette<'chamois'>, { marked: kid }: Traits = {}): Shape {
  return {
    body: [
      tube([[-0.82, 1.18, 0.1], [-0.7, 1.2, 0.3], [-0.3, 1.18, 0.33], [0.2, 1.15, 0.33], [0.52, 1.22, 0.33], [0.76, 1.3, 0.18]], coat, 7, 0.8),
      tube([[-0.5, 0.93, 0.08], [0, 0.89, 0.14], [0.45, 0.94, 0.12]], belly, 5),
      tube([[-0.8, 1.31, 0.03], [-0.6, 1.47, 0.06], [-0.2, 1.485, 0.06], [0.25, 1.46, 0.06], [0.62, 1.53, 0.05]], dark, 5, 1.3),
      ball(0.2, belly, [-0.75, 1.13, 0], [0.8, 1, 0.9]), part(new THREE.ConeGeometry(0.075, 0.28, 4), dark, { at: [-0.9, 1.14, 0], rot: [0, 0, 2.8] }),
    ],
    moves: { eat: -1.75, bound: 0.4 },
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
export function ibex(c: Palette<'ibex'>, { antlers: buck = false, marked: kid = false }: Traits = {}): Shape {
  const r = buck ? 0.66 : 0.34, n = buck ? 11 : 6, curve = CURVE(n, r), thick = (i: number) => (buck ? 0.115 : 0.05) * (1 - (0.82 * i) / (n - 1));
  const spread = (i: number, z: number) => z * (0.085 + (buck ? 0.34 : 0.1) * (i / (n - 1)) ** 1.4), at = (i: number, z: number): Ring => [0.3 + curve[i][0], 0.72 + curve[i][1], thick(i), spread(i, z)];
  return {
    body: [
      tube([[-0.92, 1.18, 0.14], [-0.8, 1.2, 0.38], [-0.35, 1.17, 0.44], [0.2, 1.17, 0.46], [0.6, 1.25, 0.45], [0.88, 1.32, 0.24]], c.coat, 7, 0.8),
      tube([[-0.6, 0.86, 0.1], [0, 0.8, 0.2], [0.5, 0.86, 0.17]], c.belly, 5),
      tube([[-0.88, 1.36, 0.03], [-0.7, 1.55, 0.05], [-0.2, 1.585, 0.06], [0.3, 1.6, 0.06], [0.68, 1.68, 0.05]], c.dark, 5, 1.2),
      ball(0.24, c.belly, [-0.86, 1.1, 0], [0.7, 1, 0.9]), part(new THREE.ConeGeometry(0.09, 0.3, 4), c.dark, { at: [-1.0, 1.24, 0], rot: [0, 0, 2.2] }),
    ],
    moves: { eat: -1.15, bound: 0.28 },
    neckAt: [0.72, 1.36, 0],
    neck: [
      tube([[-0.16, -0.14, 0.38], [0.1, 0.18, 0.27], [0.24, 0.48, 0.19], [0.28, 0.62, 0.13]], c.coat, 6, 0.78),
      tube([[0.12, 0.58, 0.12], [0.3, 0.63, 0.19], [0.54, 0.52, 0.145], [0.8, 0.36, 0.1]], c.coat, 6, 0.85), tube([[0.72, 0.4, 0.1], [0.86, 0.32, 0.085]], c.belly, 6, 0.9), ball(0.06, c.dark, [0.9, 0.36, 0], [0.7, 0.9, 1.1]),
      ...(buck ? [tube([[0.6, 0.38, 0.075], [0.6, 0.18, 0.085], [0.52, -0.06, 0.012]], c.dark, 5, 0.8)] : []),
      ...both((z) => [
        ball(0.035, EYE, [0.44, 0.63, z * 0.145]), part(new THREE.ConeGeometry(0.075, 0.28, 4), c.coat, { at: [0.15, 0.62, z * 0.26], rot: [z * 1.45, 0, 0.3] }),
        ...(kid ? [tube([[0.28, 0.76, 0.03, z * 0.07], [0.25, 0.92, 0.008, z * 0.09]], c.ridges, 4)] : [
          tube(curve.map((_, i) => at(i, z)), c.horns, 6, 1),
          ...(buck ? Array.from({ length: 8 }, (_, i) => { const a = at(i, z), b = at(i + 1, z), t = 0.35; const q = (k: number): Ring => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] * 1.22, a[3]! + (b[3]! - a[3]!) * k]; return tube([q(t), q(t + 0.32)], c.ridges, 6); }) : []),
        ]),
      ]),
    ],
    legs: fourLegs(1.0, [0.52, 0.2], [-0.62, 0.2]), leg: hoofedLeg(c.coat, c.dark, '#2a211d', 1.25),
  };
}
