import * as THREE from 'three';
import { part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, tube, wing } from '../src/render/animals/parts';

/** A head: 20 facets. An eye or a spot: 8. As in render/animals/birds.ts. */
const round = (r: number, c: string, at: Triple, scale?: Triple) => ball(r * 1.1, c, at, scale);
const bead = (r: number, c: string, at: Triple) => part(new THREE.OctahedronGeometry(r * 1.1), c, { at });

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

/* Birds that stay in the air, on still wings, at the scale of the golden eagle of the game (wings about 7 m). */

type Chord = readonly [number, number, number, number];
/** A sheet of a wing lying just under (by < 0) or over the one whose chords these are: [span, front x, back x, y]. */
const layer = (chords: readonly Chord[], by: number): Chord[] => chords.map(([z, f, b, y]) => [z, f, b, y + by]);

/** Wandering albatross, wings 10.5 m: very long, narrow and straight, white, with black ends and a black back edge. */
export function albatross(): Part[] {
  const white = '#f7f5ee', black = '#2b2a30', grey = '#d9d6cf', pink = '#f0a898', tip = '#e8c06a';
  return [
    tube([[-1.05, 0, 0.1], [-0.55, -0.02, 0.33], [0.3, 0, 0.38], [0.85, 0.06, 0.24]], white, 6), round(0.25, white, [1.08, 0.12, 0], [1.2, 0.95, 0.95]),
    tube([[1.25, 0.12, 0.11], [1.62, 0.07, 0.07]], pink, 4), tube([[1.6, 0.07, 0.075], [1.76, 0.02, 0.06], [1.82, -0.07, 0.015]], tip, 4),
    ...both((s) => [
      bead(0.035, EYE, [1.2, 0.18, s * 0.19]),
      // the inner wing white in front and black behind, the outer wing black
      wing(s, [[0.2, 0.55, -0.15, 0.06], [1.6, 0.66, -0.02, 0.3], [2.9, 0.5, -0.08, 0.34]], white),
      wing(s, [[0.2, -0.15, -0.55, 0.055], [1.6, -0.02, -0.5, 0.295], [2.9, -0.08, -0.45, 0.335]], grey),
      wing(s, [[0.3, -0.45, -0.6, 0.075], [1.6, -0.36, -0.56, 0.32], [2.9, -0.32, -0.5, 0.36]], black),
      wing(s, [[2.9, 0.5, -0.45, 0.34], [4.2, 0.22, -0.46, 0.28], [5.25, -0.42, -0.56, 0.16]], black),
      wing(s, layer([[2.9, 0.34, -0.3, 0.34], [3.8, 0.14, -0.3, 0.3]], -0.025), white),
      wing(s, [[0, -0.95, -1.5, 0.02], [0.34, -0.95, -1.45, 0.02]], white), wing(s, [[0, -1.5, -1.68, 0.021], [0.34, -1.45, -1.6, 0.021]], black),
    ]),
  ];
}

/** Bearded vulture, wings 9 m: narrow and pointed, dark, a long diamond tail, a rusty orange body and a black beard. */
export function beardedVulture(): Part[] {
  const rust = '#d9823a', cream = '#f0d9ae', slate = '#4a4c5a', dark = '#2a2a33', black = '#1d1a1c', bill = '#8d8a8c';
  return [
    tube([[-1.0, 0, 0.14], [-0.4, -0.04, 0.34], [0.45, -0.02, 0.37], [0.92, 0.06, 0.22]], rust, 6), tube([[-0.95, 0.09, 0.13], [-0.35, 0.14, 0.29], [0.5, 0.15, 0.27]], slate, 5),
    round(0.23, cream, [1.08, 0.12, 0], [1.15, 0.95, 0.95]), tube([[1.24, 0.11, 0.1], [1.48, 0.06, 0.06], [1.54, -0.08, 0.012]], bill, 4), tube([[1.24, -0.02, 0.07], [1.34, -0.34, 0.01]], black, 3),
    ...both((s) => [
      bead(0.045, '#c8382c', [1.19, 0.18, s * 0.17]), tube([[1.02, 0.2, 0.05, s * 0.17], [1.34, 0.12, 0.05, s * 0.13]], black, 3),
      wing(s, [[0.15, 0.62, -0.7, 0.06], [1.4, 0.82, -0.62, 0.26], [2.7, 0.6, -0.55, 0.4]], slate),
      wing(s, layer([[0.2, 0.45, -0.05, 0.06], [1.4, 0.58, 0.12, 0.26], [2.6, 0.42, -0.02, 0.39]], -0.025), rust),
      wing(s, [[2.7, 0.6, -0.55, 0.4], [3.6, 0.24, -0.6, 0.44], [4.5, -0.5, -0.72, 0.5]], dark),
      ...[0, 1, 2].map((i) => wing(s, [[3.45, 0.24 - i * 0.24, 0.02 - i * 0.24, 0.43], [4.45 - i * 0.2, -0.3 - i * 0.3, -0.38 - i * 0.3, 0.52 - i * 0.02]], dark)),
      wing(s, [[0, -0.7, -2.0, 0.01], [0.55, -1.45, -2.0, 0.01]], slate), wing(s, [[0, -2.0, -3.0, 0.012], [0.55, -2.0, -2.05, 0.012]], dark),
    ]),
  ];
}

/** Red kite, wings 6 m: bent at the wrist, rusty red with a grey head, pale fields under black tips, a deeply forked tail. */
export function redKite(): Part[] {
  const red = '#b5522c', rust = '#d0703a', head = '#d8d2c6', dark = '#2e2422', brown = '#6b3b2a', pale = '#f4ead6', yellow = '#eac04a';
  return [
    tube([[-0.75, 0, 0.11], [-0.25, -0.02, 0.27], [0.4, 0, 0.27], [0.75, 0.05, 0.16]], red, 6),
    round(0.2, head, [0.9, 0.09, 0], [1.15, 0.95, 0.95]), ball(0.06, yellow, [1.1, 0.07, 0]), part(new THREE.ConeGeometry(0.055, 0.18, 4), dark, { rot: [0, 0, -2.0], at: [1.19, 0.02, 0] }),
    ...both((s) => [
      bead(0.032, EYE, [1.0, 0.15, s * 0.15]),
      wing(s, [[0.12, 0.45, -0.55, 0.05], [1.35, 0.95, -0.3, 0.26]], brown), wing(s, layer([[0.2, 0.4, -0.2, 0.05], [1.35, 0.82, 0.12, 0.26]], 0.025), rust),
      wing(s, [[1.35, 0.95, -0.3, 0.26], [2.3, 0.3, -0.62, 0.3]], brown), wing(s, layer([[1.35, 0.6, -0.14, 0.26], [2.25, 0.18, -0.5, 0.3]], -0.025), pale),
      ...[0, 1, 2, 3].map((i) => wing(s, [[2.25, 0.3 - i * 0.23, 0.07 - i * 0.23, 0.3], [3.05 - i * 0.1, -0.2 - i * 0.32, -0.3 - i * 0.32, 0.4 - i * 0.02]], dark)),
      wing(s, [[0, -0.55, -1.25, 0.01], [0.3, -0.8, -1.5, 0.01], [0.82, -2.25, -2.3, 0.01]], rust),
    ]),
  ];
}

/** Snow petrel, wings 4.8 m: small and all white, with slim pointed wings, a wedge of a tail, black eyes and a short black bill. */
export function snowPetrel(): Part[] {
  const white = '#ffffff', shade = '#d5dfeb', black = '#1c1b22';
  return [
    tube([[-0.65, 0, 0.08], [-0.25, -0.02, 0.23], [0.25, 0, 0.25], [0.6, 0.05, 0.15]], white, 6),
    round(0.19, white, [0.74, 0.09, 0], [1.1, 1, 0.95]), tube([[0.88, 0.08, 0.075], [1.05, 0.05, 0.05], [1.1, -0.03, 0.012]], black, 4),
    ...both((s) => [
      bead(0.05, black, [0.85, 0.14, s * 0.15]),
      wing(s, [[0.12, 0.36, -0.42, 0.04], [0.9, 0.55, -0.2, 0.2], [1.6, 0.26, -0.3, 0.24], [2.4, -0.55, -0.66, 0.2]], white),
      wing(s, [[0.15, -0.12, -0.43, 0.02], [0.9, 0.02, -0.22, 0.18], [1.6, -0.1, -0.31, 0.22]], shade),
      wing(s, [[0, -0.55, -1.4, 0.01], [0.22, -0.55, -1.18, 0.01], [0.4, -0.6, -0.96, 0.01]], white),
    ]),
  ];
}
