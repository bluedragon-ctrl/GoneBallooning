import * as THREE from 'three';
import { COATS, type Palette } from '../src/data/coats';
import { moved, part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { stork } from '../src/render/animals/birds';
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

type Stork = Palette<'stork'>;
/** A white stork in the air, 2.7 m long: neck stretched out, red legs trailing. Its middle is at height 0. */
export const storkFlying = ({ coat, legs, bill }: Stork = COATS.stork): Part[] => [
  tube([[-0.75, 0.02, 0.05], [-0.35, 0.02, 0.2], [0.15, 0, 0.24], [0.5, 0.03, 0.13]], coat, 7), tube([[0.45, 0.03, 0.12], [0.95, 0.06, 0.065], [1.24, 0.09, 0.07]], coat, 6), ball(0.1, coat, [1.31, 0.1, 0], [1.2, 0.95, 0.9], 1),
  tube([[1.38, 0.09, 0.05], [1.95, 0.03, 0.01]], bill, 4), part(new THREE.BoxGeometry(0.34, 0.035, 0.3), coat, { at: [-0.8, 0.03, 0] }),
  ...both((s) => [ball(0.024, EYE, [1.37, 0.13, s * 0.085]), tube([[-0.5, -0.05, 0.03, s * 0.07], [-1.6, -0.04, 0.024, s * 0.05], [-1.78, -0.05, 0.03, s * 0.05]], legs, 4)]),
];
/** White in front, black behind, with black fingers spread at the tip. */
export const storkWing = ({ coat, wings }: Stork = COATS.stork): Part[] => [
  wing(1, [[0, 0.34, -0.06, 0], [0.75, 0.42, 0, 0.06], [1.35, 0.34, 0.02, 0.09]], coat), wing(1, [[0, -0.06, -0.4, 0], [0.75, 0, -0.42, 0.06], [1.35, 0.02, -0.34, 0.09]], wings),
  ...[0, 1, 2, 3, 4].map((i) => wing(1, [[1.33, 0.34 - i * 0.135, 0.21 - i * 0.135, 0.09], [2.0 - i * 0.07, 0.24 - i * 0.17, 0.15 - i * 0.17, 0.14 - i * 0.012]], wings)),
];
/** A heron in the air: the neck folded back between the shoulders, which tells it from cranes and storks. Same colours as a stork. */
export const heronFlying = ({ coat, legs, bill }: Stork): Part[] => [
  tube([[-0.7, 0.02, 0.05], [-0.35, 0, 0.18], [0.1, 0, 0.22], [0.42, 0.04, 0.16]], coat, 7),
  tube([[0.36, 0.0, 0.13], [0.72, -0.13, 0.1], [0.8, 0.0, 0.085], [0.6, 0.15, 0.08], [0.74, 0.23, 0.085]], '#d8dcdf', 6), ball(0.1, '#eceded', [0.86, 0.22, 0], [1.35, 0.9, 0.85], 1),
  tube([[0.92, 0.29, 0.035], [0.66, 0.31, 0.04], [0.36, 0.26, 0.008]], '#2f343c', 4), tube([[0.95, 0.21, 0.05], [1.45, 0.16, 0.01]], bill, 4), part(new THREE.BoxGeometry(0.28, 0.035, 0.26), coat, { at: [-0.75, 0.03, 0] }),
  ...both((s) => [ball(0.024, EYE, [0.95, 0.25, s * 0.075]), tube([[-0.45, -0.05, 0.03, s * 0.06], [-1.45, -0.05, 0.022, s * 0.05], [-1.65, -0.02, 0.028, s * 0.05]], legs, 4)]),
];
/** Broad and arched: up to the wrist, then down to a blunt, dark tip. */
export const heronWing = ({ coat, wings }: Stork): Part[] => [
  wing(1, [[0, 0.3, -0.12, 0], [0.7, 0.46, -0.06, 0.16], [1.1, 0.42, -0.04, 0.14]], coat), wing(1, [[0, -0.12, -0.42, 0], [0.7, -0.06, -0.46, 0.16], [1.1, -0.04, -0.44, 0.14]], wings),
  wing(1, [[1.1, 0.42, -0.44, 0.14], [1.55, 0.22, -0.4, 0.04], [1.85, -0.04, -0.3, -0.08]], wings),
];
type Swan = Palette<'swan'>;
/** A swan in the air, 2.9 m long: a heavy body and a very long, straight neck. */
export const swanFlying = ({ coat, shade, bill, knob }: Swan = COATS.swan): Part[] => [
  tube([[-1.0, 0.08, 0.05], [-0.7, 0.03, 0.22], [-0.15, -0.02, 0.37], [0.35, 0, 0.32], [0.68, 0.05, 0.17]], coat, 8, 0.92), tube([[-0.75, -0.08, 0.08], [-0.15, -0.16, 0.26], [0.35, -0.12, 0.2]], shade, 6),
  tube([[0.6, 0.05, 0.18], [0.98, 0.08, 0.105], [1.4, 0.11, 0.082], [1.72, 0.15, 0.09]], coat, 7), ball(0.13, coat, [1.8, 0.16, 0], [1.25, 0.95, 0.9], 1), tube([[1.9, 0.15, 0.07], [2.17, 0.08, 0.035]], bill, 5, 1.1), ball(0.05, knob, [1.93, 0.215, 0]),
  part(new THREE.ConeGeometry(0.2, 0.42, 5), coat, { rot: [0, 0, 1.5], scale: [0.5, 1, 1], at: [-1.08, 0.09, 0] }),
  ...both((s) => [ball(0.024, EYE, [1.87, 0.2, s * 0.1]), part(new THREE.BoxGeometry(0.3, 0.035, 0.13), knob, { at: [-0.86, -0.07, s * 0.09] })]),
];
/** Long and pointed, all white, its back edge a little darker. */
export const swanWing = ({ coat, shade }: Swan = COATS.swan): Part[] => [
  wing(1, [[0, 0.42, -0.2, 0], [0.75, 0.52, -0.14, 0.1], [1.35, 0.36, -0.16, 0.12], [1.95, 0.06, -0.24, 0.06], [2.25, -0.2, -0.3, 0]], coat),
  wing(1, [[0, -0.2, -0.46, 0], [0.75, -0.14, -0.44, 0.1], [1.35, -0.16, -0.4, 0.12], [1.95, -0.24, -0.34, 0.06]], shade),
];
/** Shoulders of the three. */
export const SHOULDER: Record<'stork' | 'heron' | 'swan', Triple> = { stork: [0, 0.08, 0.14], heron: [0, 0.08, 0.13], swan: [0, 0.12, 0.24] };
/** The standing heron with the pale neck and dark crest of the flying one. */
export const heronStanding = (c: Stork): Part[] => {
  const s = stork(c), pale = stork({ ...c, coat: '#d8dcdf' }), [x, y, z] = s.neckAt!;
  return [...s.body, ...moved([...pale.neck!, tube([[0.27, 0.98, 0.035], [0.1, 1.0, 0.04], [-0.2, 0.9, 0.008]], '#2f343c', 4)], x, y, z), ...s.legs!.flatMap(({ at }) => moved(s.leg!(false), ...at))];
};
