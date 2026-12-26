import * as THREE from 'three';
import { part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { COATS } from '../src/data/coats';
import { cattle } from '../src/render/animals/hoofed';
import { ball, both, EYE, fourLegs, tube, wing, type Shape } from '../src/render/animals/parts';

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

/* The Snowfield. */

const MAMMOTH = { coat: '#6d4833', dark: '#4e3325', light: '#8a6145', skin: '#6a5348', tusks: '#f3e7cb', nails: '#c9b79c' };
type MammothColors = typeof MAMMOTH;
/** A woolly mammoth: domed head, high shoulders, a back that falls to the rear, and hair down to its knees. The bull's shoulder is 4.7 m high. */
export function mammoth(kind: 'bull' | 'cow' | 'calf', colors: Partial<MammothColors> = {}): Shape {
  const { coat, dark, light, skin, tusks, nails } = { ...MAMMOTH, ...colors }, calf = kind === 'calf';
  /** A lock of hair that hangs from y. */
  const lock = (x: number, y: number, z: number, r: number, long: number, c: string, out = 0) => part(new THREE.ConeGeometry(r, long, 4), c, { rot: [Math.PI + out, 0, 0.06], scale: [1, 1, 0.5], at: [x, y - long / 2, z] });
  // from the root out, down, and up again to points that turn inwards
  const curve: Ring[] = kind === 'bull'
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

const MUSK = { ...COATS.cattle, coat: '#4f382c', dark: '#35261f', light: '#8b6d54', nose: '#5b4a42', horns: '#d9cbb0', tips: '#3a302c', hooves: '#2a2220' };
/** A musk ox: the long-haired cattle with a hump, a longer coat, a pale saddle, and horns that lie over its brow and hang down beside its face. */
export function muskOx(calf = false, colors = MUSK): Shape {
  const s = cattle(colors, { marked: true }), { coat, dark, light, horns, tips } = colors;
  s.body.push(
    tube([[-0.1, 1.72, 0.2], [0.55, 1.8, 0.44], [0.98, 1.72, 0.42], [1.2, 1.6, 0.2]], coat, 7, 1), tube([[-0.75, 1.93, 0.06], [-0.4, 1.93, 0.17], [0.0, 1.95, 0.06]], light, 6, 2.2),
    ...both((z) => Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(0.24, 1.15, 4), i % 2 ? dark : coat, { rot: [Math.PI + z * 0.05, 0, 0.05], scale: [1, 1, 0.5], at: [-1.05 + i * 0.3, 0.86, z * 0.52] }))),
  );
  if (!calf) s.neck!.push(...both((z) => [
    tube([[0.6, 0.47, 0.1, z * 0.03], [0.6, 0.46, 0.15, z * 0.18], [0.62, 0.26, 0.11, z * 0.46], [0.68, -0.08, 0.085, z * 0.62]], horns, 6),
    tube([[0.67, -0.03, 0.09, z * 0.61], [0.82, -0.27, 0.07, z * 0.74], [1.08, -0.24, 0.045, z * 0.86], [1.24, 0.02, 0.01, z * 0.92]], tips, 5),
  ]));
  return s;
}
