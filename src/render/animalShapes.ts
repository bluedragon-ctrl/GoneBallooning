import * as THREE from 'three';
import { loft, part, type Part, type Ring, type Triple } from './geometry';

/** Parts of an animal at size 1. It faces +x. The neck and legs turn around their own places. */
export interface Shape {
  body: Part[];
  neckAt?: Triple;
  neck?: Part[];
  /** Front pair first. The second kind of leg is the back one. */
  legs?: readonly { at: Triple; back: boolean }[];
  leg?: (back: boolean) => Part[];
  /** What shines at night. */
  glow?: Part[];
}

const tube = (path: Ring[], c: string, sides = 6, wide = 1) => part(loft(path, sides), c, { scale: [1, 1, wide] });
const ball = (r: number, c: string, at: Triple, scale?: Triple, detail = 0, jitter = 0) => part(new THREE.IcosahedronGeometry(r, detail), c, { at, scale, jitter, id: at[0] * 7 });
const both = (f: (z: number) => Part[]) => [-1, 1].flatMap(f);
const EYE = '#20110f';

export interface Coat { coat: string; mane: string; marked?: boolean }
export function horse({ coat, mane, marked }: Coat): Shape {
  const sock = marked ? '#f1ebe0' : '', blaze = marked;
  const leg = (back: boolean) => [
    tube(back ? [[-0.02, 0.18, 0.27], [0.08, -0.35, 0.15], [-0.12, -0.72, 0.085], [-0.04, -1.28, 0.065]] : [[0, 0.12, 0.2], [0.03, -0.38, 0.115], [0, -0.72, 0.08], [0, -1.28, 0.06]], coat, 5),
    ...(sock ? [tube([[back ? -0.08 : 0, -0.95, 0.085], [back ? -0.04 : 0, -1.3, 0.075]], sock, 5)] : []),
    part(new THREE.CylinderGeometry(0.075, 0.115, 0.16, 6), '#3a2a26', { at: [back ? -0.02 : 0.02, -1.36, 0] }),
  ];
  return {
    body: [
      tube([[-1.12, 1.68, 0.14], [-0.98, 1.68, 0.41], [-0.5, 1.64, 0.46], [0.1, 1.58, 0.44], [0.62, 1.62, 0.48], [0.98, 1.72, 0.27]], coat, 7, 0.82),
      tube([[-1.05, 1.86, 0.08], [-1.3, 1.68, 0.14], [-1.38, 1.15, 0.15], [-1.3, 0.6, 0.03]], mane, 5),
    ],
    neckAt: [0.78, 1.74, 0],
    neck: [
      tube([[-0.18, -0.14, 0.4], [0.2, 0.38, 0.28], [0.45, 0.82, 0.2], [0.54, 1.02, 0.13]], coat, 6, 0.72),
      tube([[0.4, 1.04, 0.14], [0.6, 1.0, 0.22], [0.88, 0.76, 0.165], [1.16, 0.5, 0.115], [1.26, 0.42, 0.08]], coat, 6, 0.8),
      tube([[-0.36, 0.2, 0.1], [-0.02, 0.62, 0.17], [0.24, 1.0, 0.16], [0.48, 1.24, 0.08], [0.72, 1.1, 0.03]], mane, 5, 0.5),
      ...(blaze ? [tube([[0.74, 1.05, 0.05], [1.0, 0.81, 0.055], [1.22, 0.58, 0.04]], '#f4efe6', 4, 0.8)] : []),
      ...both((z) => [
        part(new THREE.ConeGeometry(0.07, 0.26, 4), coat, { at: [0.45, 1.3, z * 0.11], rot: [z * 0.15, 0, 0.1] }),
        ball(0.042, EYE, [0.72, 0.97, z * 0.155]), ball(0.025, EYE, [1.24, 0.47, z * 0.06]),
      ]),
    ],
    leg, legs: ([[0.64, 1], [0.64, -1], [-0.76, 1], [-0.76, -1]] as const).map(([x, z]) => ({ at: [x, 1.44, z * 0.2], back: x < 0 })),
  };
}

export const sheep = (fleece: string, face: string): Shape => ({
  body: [
    ball(0.52, fleece, [-0.02, 0.86, 0], [1.3, 0.88, 0.95], 1, 0.06),
    ...([[-0.42, 1.0, 0.2], [-0.4, 0.98, -0.22], [0, 1.1, 0.2], [0.02, 1.1, -0.18], [0.42, 1.0, 0.16], [0.4, 1.02, -0.18], [0.1, 0.8, 0.36], [-0.3, 0.76, 0.34], [0.1, 0.8, -0.36], [-0.3, 0.76, -0.34]] as Triple[]).map((p) => ball(0.27, fleece, p, undefined, 0, 0.03)),
    ball(0.13, fleece, [-0.74, 0.86, 0]),
  ],
  neckAt: [0.58, 1.02, 0],
  neck: [
    tube([[-0.1, -0.05, 0.2], [0.12, 0.12, 0.17]], fleece), tube([[0.05, 0.16, 0.14], [0.2, 0.18, 0.17], [0.42, 0.04, 0.12], [0.54, -0.04, 0.075]], face, 6, 0.85),
    ball(0.17, fleece, [0.08, 0.3, 0]),
    ...both((z) => [part(new THREE.ConeGeometry(0.065, 0.26, 4), face, { at: [0.12, 0.2, z * 0.25], rot: [z * 1.9, 0, 0] }), ball(0.028, '#f1d98a', [0.3, 0.19, z * 0.12])]),
  ],
  leg: () => [tube([[0, 0, 0.085], [0, -0.55, 0.06]], face, 5)],
  legs: ([[0.36, 0.2], [0.36, -0.2], [-0.4, 0.2], [-0.4, -0.2]] as const).map(([x, z]) => ({ at: [x, 0.55, z], back: false })),
});

/** Sitting upright, or stretched out in a leap. */
export const hare = (coat: string, alert: boolean): Shape => ({
  body: [
    tube(alert ? [[-0.36, 0.2, 0.1], [-0.28, 0.27, 0.23], [-0.08, 0.38, 0.23], [0.1, 0.56, 0.17], [0.16, 0.7, 0.1]] : [[-0.5, 0.3, 0.1], [-0.36, 0.4, 0.22], [-0.05, 0.42, 0.21], [0.28, 0.38, 0.15], [0.4, 0.42, 0.09]], coat, 7, 0.82),
    ...(alert ? [tube([[0.12, 0.3, 0.1], [0.2, 0.5, 0.1], [0.23, 0.66, 0.06]], '#efe3cf', 5, 0.8)] : []),
    ball(0.1, '#f7f1e6', alert ? [-0.42, 0.24, 0] : [-0.54, 0.42, 0]),
    ...both((z) => alert
      ? [ball(0.17, coat, [-0.2, 0.2, z * 0.16], [1.3, 1, 0.6]), tube([[-0.3, 0.05, 0.05, z * 0.17], [0.08, 0.04, 0.045, z * 0.17]], coat, 4), tube([[0.12, 0.45, 0.06, z * 0.08], [0.17, 0.02, 0.035, z * 0.09]], coat, 4)]
      : [tube([[-0.35, 0.35, 0.13, z * 0.12], [-0.66, 0.16, 0.06, z * 0.13], [-0.85, 0.12, 0.03, z * 0.13]], coat, 4), tube([[0.28, 0.34, 0.07, z * 0.08], [0.55, 0.16, 0.035, z * 0.08], [0.64, 0.14, 0.02, z * 0.08]], coat, 4)]),
  ],
  neckAt: alert ? [0.17, 0.72, 0] : [0.42, 0.44, 0],
  neck: [
    tube([[-0.1, 0.05, 0.08], [0.02, 0.08, 0.13], [0.15, 0.03, 0.1], [0.23, -0.01, 0.045]], coat, 6, 0.88), ball(0.024, '#6b3b33', [0.24, 0.01, 0]),
    ...both((z) => [
      tube([[-0.03, 0.14, 0.035, z * 0.05], [-0.09, 0.36, 0.065, z * 0.1], [-0.14, 0.58, 0.012, z * 0.12]], coat, 4), ball(0.03, '#43312a', [-0.14, 0.56, z * 0.12]),
      ball(0.026, EYE, [0.09, 0.1, z * 0.105]),
    ]),
  ],
});

export const boar = (coat: string, piglet: boolean): Shape => ({
  body: [
    tube([[-0.92, 0.88, 0.1], [-0.78, 0.86, 0.32], [-0.3, 0.92, 0.41], [0.25, 0.98, 0.47], [0.62, 0.96, 0.4], [0.8, 0.92, 0.25]], coat, 7, 0.76),
    tube([[-0.98, 0.95, 0.03], [-1.12, 0.72, 0.025], [-1.1, 0.55, 0.04]], '#3a2b26', 4),
    ...(piglet
      ? both((z) => [0.2, 0.34].map((y, i) => tube([[-0.7, 0.92 + y * 0.55, 0.035, z * (0.23 - i * 0.09)], [0, 1.05 + y * 0.72, 0.045, z * (0.27 - i * 0.12)], [0.6, 1.0 + y * 0.7, 0.035, z * (0.23 - i * 0.09)]], '#f0d3a0', 4)))
      : Array.from({ length: 9 }, (_, i) => part(new THREE.ConeGeometry(0.09, 0.3, 4), '#33261f', { at: [-0.55 + i * 0.15, 1.36 + Math.sin(i * 0.36) * 0.12 - (i < 2 ? 0.04 : 0), 0], rot: [0, 0, 0.55], scale: [1, 1, 0.6] }))),
  ],
  neckAt: [0.7, 0.92, 0],
  neck: [
    tube([[-0.12, 0, 0.36], [0.16, -0.02, 0.29], [0.42, -0.14, 0.18], [0.7, -0.28, 0.115], [0.76, -0.3, 0.115]], coat, 7, 0.8),
    part(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 7), '#a77b70', { rot: [0, 0, Math.PI / 2 - 0.3], at: [0.79, -0.31, 0] }),
    ...both((z) => [
      part(new THREE.ConeGeometry(0.11, 0.28, 4), '#3f2f28', { at: [0.08, 0.32, z * 0.18], rot: [z * 0.35, 0, 0.15] }),
      ball(0.03, EYE, [0.34, 0.02, z * 0.165]),
      ...(piglet ? [] : [tube([[0.56, -0.32, 0.045, z * 0.1], [0.64, -0.26, 0.04, z * 0.19], [0.62, -0.08, 0.008, z * 0.22]], '#f7efdc', 4)]),
    ]),
  ],
  legs: ([[0.42, 0.2], [0.42, -0.2], [-0.56, 0.18], [-0.56, -0.18]] as const).map(([x, z]) => ({ at: [x, 0.66, z], back: x < 0 })),
  leg: (b) => [tube([[0, 0.1, b ? 0.2 : 0.17], [b ? -0.06 : 0, -0.28, 0.085], [0, -0.58, 0.06]], piglet ? coat : '#46342b', 5), part(new THREE.CylinderGeometry(0.05, 0.075, 0.1, 5), '#241a17', { at: [0.02, -0.61, 0] })],
});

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
      ball(2.3, '#5f8f3f', [-1.2, 10.2, 0], [1.15, 0.85, 1.1], 1, 0.2), ball(1.6, '#6f9f48', [0.9, 9.7, 0.7], [1, 0.85, 1], 1, 0.15), ball(1.5, '#567f3a', [-2.8, 9.4, -0.7], [1, 0.85, 1], 1, 0.15), ball(1.3, '#77a850', [-0.7, 9.4, 1.8], [1, 0.85, 1], 1, 0.12),
      ...[[3.1, 1.2, 0.5], [-3.6, 1.7, 0.6], [2.2, -2.2, 0.45]].map(([x, z, r]) => ball(r, '#a5968c', [x, top(x, z), z], [1.2, 0.8, 1], 0, 0.06)),
      ...Array.from({ length: 90 }, (_, i) => { const a = spot(i, 1) * 6.283, r = 0.35 + 0.6 * Math.sqrt(spot(i, 2)), x = Math.cos(a) * r * 5.9, z = Math.sin(a) * r * 4.5; return ball(0.17, BLOOMS[Math.floor(a * 3 + spot(i, 3)) % 5], [x, top(x, z) + 0.1, z]); }),
    ],
    neckAt: [5.2, 2.7, 0],
    neck: [
      tube([[-0.8, -0.3, 1.05], [0.9, 0.3, 0.8], [2.1, 1.3, 0.68], [2.6, 1.9, 0.6]], skin, 7), tube([[2.0, 2.0, 0.6], [2.6, 2.15, 0.95], [3.5, 1.95, 0.85], [4.3, 1.6, 0.5], [4.5, 1.5, 0.3]], skin, 8, 0.95),
      tube([[3.0, 1.35, 0.3], [4.35, 1.2, 0.2]], '#c9b984', 5, 1.6), ball(0.75, '#7fa04a', [2.75, 2.85, 0], [1.25, 0.5, 1.05], 1, 0.04),
      ...both((z) => [ball(0.19, '#f1cf6b', [3.45, 2.3, z * 0.72]), ball(0.12, EYE, [3.54, 2.31, z * 0.8])]),
      ball(0.16, BLOOMS[0], [2.8, 3.25, 0.25]), ball(0.16, BLOOMS[2], [2.4, 3.2, -0.2]),
    ],
    legs: ([[3.5, 2.7], [3.5, -2.7], [-3.5, 2.7], [-3.5, -2.7]] as const).map(([x, z]) => ({ at: [x, 2.3, z], back: false })),
    leg: () => [tube([[0, 0.4, 1.2], [0.1, -1.1, 0.95], [0.1, -2.25, 1.1]], skin, 7), tube([[0.1, -1.95, 1.16], [0.1, -2.3, 1.2]], dark, 7)],
  };
}

/** A giant hare with antlers whose markings glow at night. `glow` holds the shining parts. */
export function moonHare(coat: string, alert: boolean): Shape {
  const shape = hare(coat, alert);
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
  for (const p of head) for (let i = 0; i < p.pos.length; i += 3) {
    p.pos[i] += nx;
    p.pos[i + 1] += ny;
  }
  shape.glow = [...head, ...both((z) => flank.map(([x, y, q]) => star(0.03, [x, y, z * q])))];
  return shape;
}

/* Birds. */

/** A flat wing from the shoulder outwards: chords with [span, front x, back x, y]. Drawn from both sides. */
export function wing(s: number, chords: readonly (readonly [number, number, number, number])[], color: string): Part {
  const t: number[] = [], quad = (a: Triple, b: Triple, c: Triple, d: Triple) => { for (const f of [[a, b, c], [a, c, b], [a, c, d], [a, d, c]]) for (const v of f) t.push(...v); };
  for (let i = 1; i < chords.length; i++) {
    const [z0, f0, b0, y0] = chords[i - 1], [z1, f1, b1, y1] = chords[i];
    quad([f0, y0, s * z0], [f1, y1, s * z1], [b1, y1, s * z1], [b0, y0, s * z0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3));
  return part(g, color);
}


const WHITE = '#f4f1ea', BLACK = '#2f2d35', RED = '#e2492f';
const storkBody = () => [
  tube([[-0.72, 1.28, 0.06], [-0.35, 1.42, 0.22], [0.12, 1.46, 0.27], [0.5, 1.52, 0.12]], WHITE),
  tube([[-1.0, 1.16, 0.03], [-0.6, 1.4, 0.2], [-0.25, 1.5, 0.21]], BLACK, 6, 1.15),
];
/** From where it joins the body. */
const storkNeck = () => [
  tube([[0, 0, 0.12], [0.18, 0.33, 0.075], [0.1, 0.68, 0.06], [0.2, 0.9, 0.09], [0.34, 0.9, 0.05]], WHITE), tube([[0.3, 0.9, 0.05], [0.83, 0.76, 0.01]], RED, 4),
  ...both((z) => [ball(0.032, EYE, [0.25, 0.93, z * 0.085])]),
];
/** A white stork. Black flight feathers and red legs and beak tell it from the grey crane of the marshes. */
export const stork = (): Shape => ({
  body: storkBody(), neckAt: [0.42, 1.52, 0], neck: storkNeck(),
  leg: () => [tube([[0, 0, 0.045], [-0.03, -0.6, 0.03], [0.02, -1.28, 0.028]], RED, 4), tube([[-0.03, -1.28, 0.025], [0.25, -1.28, 0.02]], RED, 4)],
  legs: [-0.1, 0.1].map((z) => ({ at: [-0.05, 1.3, z], back: false })),
});
/** Sitting, its belly at height 0. */
export const storkSitting = (): { body: Part[]; neck: Part[]; neckAt: Triple } => ({ body: storkBody().map((p) => { for (let i = 1; i < p.pos.length; i += 3) p.pos[i] -= 1.2; return p; }), neck: storkNeck(), neckAt: [0.42, 0.32, 0] });
export const storkGliding = (): Part[] => [
    tube([[-0.75, 0, 0.05], [-0.35, 0.02, 0.2], [0.15, 0, 0.24], [0.5, 0.03, 0.12], [0.95, 0.06, 0.065], [1.3, 0.08, 0.09], [1.45, 0.07, 0.05]], WHITE), tube([[1.4, 0.07, 0.05], [2.0, 0.02, 0.01]], RED, 4), ball(0.03, EYE, [1.36, 0.12, 0.07]), ball(0.03, EYE, [1.36, 0.12, -0.07]),
    part(new THREE.ConeGeometry(0.2, 0.45, 5), WHITE, { rot: [0, 0, -1.57], scale: [1, 0.3, 1], at: [-0.85, 0, 0] }),
    ...both((s) => [
      wing(s, [[0.1, 0.42, 0.02, 0.1], [0.9, 0.5, 0.06, 0.2], [1.7, 0.4, 0.12, 0.24]], WHITE), wing(s, [[0.1, 0.02, -0.42, 0.1], [0.9, 0.06, -0.42, 0.2], [1.7, 0.12, -0.36, 0.24]], BLACK),
      ...[0, 1, 2, 3, 4].map((i) => wing(s, [[1.68, 0.4 - i * 0.15, 0.24 - i * 0.15, 0.24], [2.45 - i * 0.1, 0.34 - i * 0.2, 0.24 - i * 0.2, 0.34 - i * 0.015]], BLACK)),
      tube([[-0.5, -0.05, 0.03, s * 0.07], [-1.55, -0.02, 0.022, s * 0.06]], RED, 4),
    ]),
];

/** A skylark in the air, about 1 m long: larger than life, or it could not be seen from the balloon. */
export const skylark = (): Part[] => {
  const back = '#a5835a', belly = '#f0e2c4';
  return [
    tube([[-0.36, 0, 0.07], [-0.08, -0.01, 0.17], [0.16, 0.05, 0.15], [0.3, 0.16, 0.1]], back), tube([[-0.3, -0.04, 0.04], [-0.06, -0.06, 0.15], [0.16, -0.01, 0.14], [0.27, 0.08, 0.07]], belly),
    ball(0.13, back, [0.34, 0.24, 0], undefined, 1), part(new THREE.ConeGeometry(0.035, 0.16, 4), '#c9a06a', { rot: [0, 0, -1.6], at: [0.52, 0.22, 0] }), tube([[0.3, 0.34, 0.05], [0.18, 0.41, 0.03], [0.08, 0.45, 0.006]], back, 4),
    part(new THREE.BoxGeometry(0.34, 0.03, 0.18), '#7d5f42', { at: [-0.48, -0.01, 0] }), ...both((s) => [part(new THREE.BoxGeometry(0.3, 0.028, 0.035), belly, { at: [-0.49, -0.01, s * 0.1] }), ball(0.024, EYE, [0.4, 0.27, s * 0.105])]),
  ];
};
/** One wing, spread along +z from the shoulder. */
export const skylarkWing = (): Part[] => [wing(1, [[0, 0.2, -0.2, 0], [0.34, 0.26, -0.18, 0]], '#b8966a'), wing(1, [[0.34, 0.26, -0.18, 0], [0.72, 0.14, -0.2, 0], [0.9, -0.02, -0.18, 0]], '#7d5f42')];
