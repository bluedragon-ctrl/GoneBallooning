import * as THREE from 'three';
import { COATS, type Palette } from '../src/data/coats';
import { part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, tube, wing } from '../src/render/animals/parts';

/** Drafts of animals that are not in the game yet. They face +x, in metres. */

/** A long dragon that swims through the air like a ribbon, with a mane of petals. Metres. */
export function petalDragon(): Part[] {
  const n = 34, at = (k: number): Triple => [-17 + 32 * k, 8 + Math.sin(k * 9.5) * 2.1 + k * 2.5, Math.sin(k * 6.5 + 1) * 3.4];
  const wide = (k: number) => 0.12 + 0.95 * Math.sin(Math.min(1, k * 1.25 + 0.03) * 1.75) ** 0.8;
  const spine = Array.from({ length: n + 1 }, (_, i): Ring => { const [x, y, z] = at(i / n); return [x, y, wide(i / n), z]; });
  const belly = spine.map(([x, y, r, z]): Ring => [x + 0.05, y - r * 0.42, r * 0.72, z]);
  const [hx, hy, hz] = at(1), parts = [tube(spine, '#5fa58c', 7), tube(belly, '#f3e3b5', 6)];
  for (let i = 3; i < n * 3; i++) {
    const k = i / (n * 3), [x, y, z] = at(k), r = wide(k);
    parts.push(part(new THREE.ConeGeometry(0.26 + r * 0.16, 0.95 + r * 0.5, 4), ['#f3a7c0', '#f9d3dd', '#ec7f9f'][i % 3], { rot: [(i % 2 ? 1 : -1) * 0.4, 0, 0.95], scale: [1, 1, 0.5], at: [x - 0.3, y + r * 1.0, z + (i % 2 ? 0.16 : -0.16)] }));
  }
  for (const k of [0.36, 0.78]) { const [x, y, z] = at(k); parts.push(...both((s) => [tube([[x, y - 0.3, 0.42, z + s * 0.7], [x - 0.8, y - 1.5, 0.25, z + s * 1.2], [x - 0.2, y - 2.2, 0.16, z + s * 1.25]], '#5fa58c', 5), ...[-0.3, 0, 0.3].map((q) => tube([[x - 0.2, y - 2.2, 0.12, z + s * 1.25], [x + 0.4, y - 2.4, 0.03, z + s * 1.25 + q]], '#f3e3b5', 4))])); }
  for (let i = 0; i < 5; i++) { const [x, y, z] = at(0); parts.push(tube([[x + 0.3, y, 0.12, z], [x - 1.2, y + (i - 2) * 0.5, 0.36, z + (i % 2 ? 0.3 : -0.3)], [x - 2.6, y + (i - 2) * 1.0, 0.03, z]], i % 2 ? '#f9d3dd' : '#ec7f9f', 4)); }
  parts.push(
    tube([[hx - 0.6, hy, 0.95, hz], [hx + 0.5, hy + 0.3, 1.2, hz], [hx + 1.5, hy + 0.1, 0.9, hz], [hx + 2.6, hy - 0.2, 0.62, hz], [hx + 3.2, hy - 0.25, 0.45, hz]], '#5fa58c', 8), tube([[hx + 0.6, hy - 0.65, 0.5, hz], [hx + 2.9, hy - 0.7, 0.3, hz]], '#f3e3b5', 6),
    ...both((s) => [
      tube([[hx + 0.2, hy + 1.1, 0.2, hz + s * 0.5], [hx - 0.8, hy + 2.1, 0.15, hz + s * 0.9], [hx - 1.9, hy + 2.5, 0.03, hz + s * 1.0]], '#f6ecd0', 5),
      ball(0.27, '#fbe08a', [hx + 1.2, hy + 0.65, hz + s * 0.72]), ball(0.15, EYE, [hx + 1.36, hy + 0.68, hz + s * 0.85]),
      tube([[hx + 3.0, hy - 0.1, 0.08, hz + s * 0.35], [hx + 2.6, hy - 0.9, 0.06, hz + s * 1.5], [hx + 0.8, hy - 1.3, 0.015, hz + s * 2.4]], '#f9d3dd', 4),
      ...[0, 1, 2, 3, 4].map((i) => part(new THREE.ConeGeometry(0.75, 2.8, 4), ['#f3a7c0', '#f9d3dd', '#ec7f9f'][i % 3], { rot: [s * (0.35 + i * 0.42), 0, 1.15], scale: [1, 1, 0.5], at: [hx - 1.0, hy + 1.35 - i * 0.6, hz + s * (0.5 + Math.sin(i * 0.8) * 0.9)] })),
    ]),
  );
  return parts;
}

export interface SmallBird { back: string; belly: string; wings: string; tips: string; crest: number; face?: string; bill: string }
export const LAPWING: SmallBird = { back: '#3f7a62', belly: '#f7f4ec', wings: '#35685a', tips: '#26262e', crest: 0.3, face: '#26262e', bill: '#26262e' };
/** About 1 m long: larger than life, or it could not be seen from the balloon. */
export function smallBird(b: SmallBird, pose: 'stand' | 'up' | 'down'): Part[] {
  const stand = pose === 'stand', y = stand ? 0.42 : 0, lift = pose === 'up' ? 0.55 : pose === 'down' ? -0.3 : 0;
  return [
    tube([[-0.36, y, 0.07], [-0.08, y - 0.01, 0.17], [0.16, y + 0.05, 0.15], [0.3, y + 0.16, 0.1]], b.back), tube([[-0.3, y - 0.04, 0.04], [-0.06, y - 0.06, 0.15], [0.16, y - 0.01, 0.14], [0.27, y + 0.08, 0.07]], b.belly),
    ball(0.13, b.back, [0.34, y + 0.24, 0], undefined, 1), ...(b.face ? [ball(0.1, b.face, [0.385, y + 0.2, 0], undefined, 1), ball(0.125, b.face, [0.22, y + 0.04, 0], undefined, 1)] : []),
    part(new THREE.ConeGeometry(0.035, 0.16, 4), b.bill, { rot: [0, 0, -1.6], at: [0.52, y + 0.22, 0] }), tube([[0.3, y + 0.34, 0.05], [0.18, y + 0.36 + b.crest * 0.6, 0.03], [0.12 - b.crest * 0.4, y + 0.36 + b.crest, 0.006]], b.face ?? b.back, 4),
    part(new THREE.BoxGeometry(0.34, 0.03, 0.18), b.tips, { at: [-0.48, y - 0.01, 0] }), ...both((s) => [part(new THREE.BoxGeometry(0.3, 0.028, 0.035), b.belly, { at: [-0.49, y - 0.01, s * 0.1] }), ball(0.024, EYE, [0.4, y + 0.27, s * 0.105])]),
    ...both((s) => stand ? [tube([[-0.5, y, 0.02, s * 0.1], [-0.12, y + 0.04, 0.12, s * 0.12], [0.14, y + 0.09, 0.05, s * 0.12]], b.wings, 5), tube([[0, y - 0.1, 0.018, s * 0.06], [0, 0, 0.015, s * 0.06]], '#a0603f', 4)] : [
      wing(s, [[0.08, 0.2, -0.2, 0.07], [0.42, 0.26, -0.18, 0.07 + lift * 0.55]], b.wings), wing(s, [[0.42, 0.26, -0.18, 0.07 + lift * 0.55], [0.8, 0.14, -0.2, 0.07 + lift], [0.98, -0.02, -0.18, 0.07 + lift * 1.2]], b.tips)]),
  ];
}

/** A crane in the air, 2.6 m long: neck and legs stretched out, wings like boards with dark, spread fingers. Its middle is at height 0. */
export const craneFlying = ({ coat, tail, legs, bill, crown }: Palette<'crane'> = COATS.crane): Part[] => [
  tube([[-0.62, 0.02, 0.05], [-0.3, 0, 0.19], [0.15, 0, 0.24], [0.5, 0.04, 0.12]], coat, 7), tube([[0.45, 0.04, 0.11], [0.95, 0.06, 0.055], [1.32, 0.1, 0.06]], coat, 5),
  tube([[0.55, -0.01, 0.075], [1.0, 0.02, 0.05], [1.25, 0.05, 0.045]], tail, 5), ball(0.095, coat, [1.38, 0.11, 0], [1.25, 0.95, 0.9], 1), ball(0.06, crown, [1.4, 0.18, 0]), tube([[1.45, 0.1, 0.045], [1.85, 0.05, 0.01]], bill, 4),
  tube([[-0.5, 0.08, 0.14], [-0.8, 0.07, 0.13], [-1.0, 0.02, 0.03]], tail, 6, 1.5),
  ...both((s) => [ball(0.022, EYE, [1.43, 0.13, s * 0.08]), tube([[-0.45, -0.06, 0.03, s * 0.07], [-1.75, -0.05, 0.022, s * 0.05]], legs, 4)]),
];
/** One wing, spread along +z from the shoulder. */
export const craneWing = ({ coat, tail }: Palette<'crane'> = COATS.crane): Part[] => [
  wing(1, [[0, 0.32, -0.1, 0], [0.8, 0.42, -0.08, 0.06], [1.45, 0.32, -0.08, 0.08]], coat), wing(1, [[0, -0.1, -0.36, 0], [0.8, -0.08, -0.38, 0.06], [1.45, -0.08, -0.34, 0.08]], tail),
  ...[0, 1, 2, 3, 4].map((i) => wing(1, [[1.43, 0.32 - i * 0.13, 0.2 - i * 0.13, 0.08], [2.15 - i * 0.07, 0.24 - i * 0.17, 0.16 - i * 0.17, 0.12 - i * 0.012]], tail)),
];

const BUZZARD = { coat: '#6e4a30', head: '#7d5638', bill: '#3a3230', cere: '#eac04a', wings: '#7f5a3b', pale: '#e8d6b4', dark: '#3b2a22', tail: '#b9946a' };
/** A common buzzard on still wings, 7 m across like the birds that circle today: broad wings in a shallow V, a short fan for a tail, pale fields under dark wing tips. */
export const buzzard = (c = BUZZARD): Part[] => [
  tube([[-0.8, 0, 0.14], [-0.25, -0.02, 0.33], [0.45, 0, 0.33], [0.85, 0.05, 0.2]], c.coat, 7), tube([[-0.05, -0.16, 0.2], [0.35, -0.13, 0.26], [0.62, -0.08, 0.17]], c.pale, 6),
  ball(0.24, c.head, [0.98, 0.09, 0], [1.1, 0.95, 0.95], 1), ball(0.07, c.cere, [1.21, 0.07, 0]), part(new THREE.ConeGeometry(0.06, 0.2, 5), c.bill, { rot: [0, 0, -2.0], at: [1.3, 0.02, 0] }),
  ...both((s) => [
    ball(0.035, EYE, [1.1, 0.16, s * 0.17]),
    wing(s, [[0.1, 0.72, -0.62, 0.06], [1.3, 0.86, -0.66, 0.26], [2.2, 0.68, -0.52, 0.42]], c.wings),
    // seen from below: a pale band behind a brown front edge, and a dark patch at the bend
    wing(s, [[0.2, 0.2, -0.6, 0.03], [1.3, 0.28, -0.64, 0.225], [2.2, 0.2, -0.5, 0.385]], c.pale), wing(s, [[1.75, 0.76, 0.18, 0.3], [2.25, 0.66, 0.12, 0.385]], c.dark), wing(s, [[0.2, -0.56, -0.68, 0.065], [1.3, -0.6, -0.74, 0.265], [2.2, -0.46, -0.6, 0.425]], c.dark),
    ...[0, 1, 2, 3, 4].map((i) => wing(s, [[2.18, 0.68 - i * 0.24, 0.45 - i * 0.24, 0.42], [3.3 - i * i * 0.055, 0.5 - i * 0.33, 0.38 - i * 0.33, 0.68 - i * 0.03]], i ? c.dark : c.wings)),
    wing(s, [[0, -0.6, -1.5, 0.01], [0.42, -0.9, -1.48, 0.01], [0.8, -1.25, -1.36, 0.01]], c.tail), wing(s, [[0, -1.5, -1.64, 0.012], [0.42, -1.48, -1.61, 0.012], [0.84, -1.36, -1.47, 0.012]], c.dark),
  ]),
];
