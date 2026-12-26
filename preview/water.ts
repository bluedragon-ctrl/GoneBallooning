import * as THREE from 'three';
import { AIR_COATS } from '../src/data/coats';
import { moved, part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, tube, wing } from '../src/render/animals/parts';
import { eagle } from '../src/render/animals/birds';
import { fish } from '../src/render/animals/fish';
import { FISH_LOOKS } from '../src/data/fishLooks';

/** Drafts of animals of lakes and rivers. They face +x, in metres. Those that swim have the water at y = 0. */

/** A flat fin through corners, seen from both sides. */
export function fin(corners: readonly Triple[], color: string): Part {
  const t: number[] = [];
  for (let i = 1; i < corners.length - 1; i++) for (const f of [[0, i, i + 1], [0, i + 1, i]]) for (const k of f) t.push(...corners[k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3));
  return part(g, color);
}
const turned = (parts: Part[], a: number) => { for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1]; pos[i] = x * Math.cos(a) - y * Math.sin(a); pos[i + 1] = x * Math.sin(a) + y * Math.cos(a); } return parts; };
export const tilted = turned;

export const scaled = (parts: Part[], s: number) => { for (const { pos } of parts) for (let i = 0; i < pos.length; i++) pos[i] *= s; return parts; };
/** The rings a jump leaves, and the spray. */
export const splash = (r: number): Part[] => [...[1, 0.62].map((q) => part(new THREE.TorusGeometry(r * q, 0.05 * r, 3, 18), '#eef6f6', { rot: [Math.PI / 2, 0, 0], at: [0, 0.03, 0], scale: [1, 1, 0.5] })), ...Array.from({ length: 11 }, (_, i) => ball(0.05 + (i % 3) * 0.02, '#f4fafa', [Math.cos(i * 2.4) * r * (0.2 + (i % 4) * 0.12), 0.15 + ((i * 7) % 5) * 0.14, Math.sin(i * 2.4) * r * (0.2 + (i % 4) * 0.12)]))];

/* Birds. */
export function swan(young = false, proud = false): Part[] {
  const coat = young ? '#b3aba3' : '#fbfaf5', shade = young ? '#978f88' : '#e9ebec', bill = young ? '#6d6467' : '#ee8a3c', black = '#2a2529';
  return [
    tube([[-1.05, 0.42, 0.04], [-0.75, 0.24, 0.24], [-0.15, 0.14, 0.4], [0.4, 0.18, 0.36], [0.72, 0.36, 0.16]], coat, 8, 0.95),
    tube([[0.55, 0.26, 0.2], [0.82, 0.62, 0.125], [0.72, 1.0, 0.095], [0.55, 1.28, 0.085], [0.62, 1.52, 0.09], [0.8, 1.58, 0.1]], coat, 7), ball(0.14, coat, [0.84, 1.55, 0], [1.2, 0.95, 0.9], 1),
    tube([[0.94, 1.54, 0.075], [1.22, 1.42, 0.04]], bill, 5, 1.1), ball(0.055, black, [0.96, 1.6, 0]), part(new THREE.ConeGeometry(0.15, 0.4, 5), coat, { rot: [0, 0, 1.15], at: [-1.1, 0.4, 0] }),
    ...both((s) => [
      ball(0.026, EYE, [0.9, 1.59, s * 0.11]),
      ...(proud ? [0, 1, 2].map((i) => tube([[0.4 - i * 0.12, 0.42 + i * 0.05, 0.12, s * 0.3], [-0.25 - i * 0.12, 0.78 + i * 0.1, 0.17 - i * 0.02, s * (0.43 - i * 0.06)], [-0.95 - i * 0.05, 0.82 + i * 0.16, 0.03, s * (0.3 - i * 0.07)]], i % 2 ? shade : coat, 5, 1))
        : [tube([[0.42, 0.32, 0.1, s * 0.27], [-0.15, 0.4, 0.19, s * 0.27], [-0.95, 0.5, 0.03, s * 0.1]], coat, 6), tube([[-0.1, 0.27, 0.1, s * 0.36], [-0.85, 0.4, 0.03, s * 0.22]], shade, 5)]),
    ]),
  ];
}
export function goose(pose: 'stand' | 'graze' | 'swim' | 'up' | 'down'): Part[] {
  const coat = '#94877b', dark = '#5f544d', pale = '#d9d1c4', bill = '#ea8f45', legs = '#e58a5a', fly = pose === 'up' || pose === 'down', y = pose === 'swim' ? 0.18 : fly ? 0 : 0.68, lift = pose === 'up' ? 0.75 : -0.4;
  const neck: Ring[] = fly ? [[0.42, y + 0.05, 0.14], [0.8, y + 0.08, 0.08], [1.12, y + 0.12, 0.08]] : pose === 'graze' ? [[0.4, y + 0.06, 0.15], [0.72, y, 0.08], [0.86, 0.3, 0.075], [0.95, 0.16, 0.08]] : [[0.38, y + 0.1, 0.16], [0.56, y + 0.4, 0.085], [0.54, y + 0.72, 0.07], [0.64, y + 0.84, 0.08]];
  const [hx, hy] = neck.at(-1)!;
  return [
    tube([[-0.72, y + 0.12, 0.04], [-0.45, y + 0.02, 0.2], [0, y, 0.29], [0.35, y + 0.05, 0.22], [0.5, y + 0.12, 0.1]], coat, 7), tube([[-0.68, y + 0.02, 0.05], [-0.4, y - 0.08, 0.17], [-0.08, y - 0.07, 0.22]], pale, 6), tube(neck, coat, 6), ball(0.115, coat, [hx + 0.03, hy, 0], [1.2, 1, 0.9], 1),
    pose === 'graze' ? tube([[hx + 0.06, hy - 0.02, 0.055], [hx + 0.14, 0.03, 0.02]], bill, 4) : tube([[hx + 0.1, hy, 0.06], [hx + 0.32, hy - 0.05, 0.025]], bill, 4), part(new THREE.BoxGeometry(0.3, 0.04, 0.24), pale, { at: [-0.78, y + 0.13, 0] }),
    ...both((s) => [ball(0.02, EYE, [hx + 0.07, hy + 0.035, s * 0.09]),
      ...(fly ? [wing(s, [[0.1, 0.28, -0.26, y + 0.1], [0.62, 0.36, -0.22, y + 0.1 + lift * 0.45]], coat), wing(s, [[0.62, 0.36, -0.22, y + 0.1 + lift * 0.45], [1.2, 0.16, -0.24, y + 0.1 + lift * 0.9], [1.5, -0.1, -0.24, y + 0.1 + lift]], dark)]
        : [tube([[0.24, y + 0.12, 0.08, s * 0.2], [-0.2, y + 0.14, 0.15, s * 0.19], [-0.78, y + 0.14, 0.03, s * 0.08]], dark, 6)]),
      ...(pose === 'stand' || pose === 'graze' ? [tube([[0, 0.5, 0.035, s * 0.12], [0.02, 0.03, 0.028, s * 0.12]], legs, 4), part(new THREE.BoxGeometry(0.2, 0.03, 0.14), legs, { at: [0.08, 0.02, s * 0.12] })] : [])]),
  ];
}
export function pelican(pose: 'swim' | 'glide'): Part[] {
  const coat = '#fbf6ee', dark = '#3a3638', bill = '#efc04e', pouch = '#ee9440', y = pose === 'swim' ? 0.24 : 0, glide = pose === 'glide';
  const hx = glide ? 0.78 : 0.72, hy = glide ? 0.34 : 1.12;
  return [
    tube([[-0.95, y + 0.16, 0.06], [-0.6, y + 0.06, 0.28], [0, y, 0.42], [0.45, y + 0.08, 0.32], [0.7, y + 0.2, 0.14]], coat, 8), tube(glide ? [[0.5, 0.1, 0.2], [0.62, 0.3, 0.13], [hx, hy, 0.13]] : [[0.5, y + 0.12, 0.22], [0.74, y + 0.42, 0.13], [0.6, y + 0.7, 0.11], [hx, hy, 0.13]], coat, 6), ball(0.17, coat, [hx, hy, 0], [1.2, 1, 0.9], 1), tube([[hx - 0.08, hy + 0.12, 0.05], [hx - 0.32, hy + 0.12, 0.01]], coat, 4),
    tube([[hx + 0.12, hy + 0.01, 0.06], [hx + 0.95, hy - 0.2, 0.03]], bill, 4, 1.4), tube([[hx + 0.05, hy - 0.08, 0.07], [hx + 0.3, hy - 0.2, 0.13], [hx + 0.9, hy - 0.24, 0.015]], pouch, 6, 0.75),
    ...both((s) => [ball(0.03, EYE, [hx + 0.09, hy + 0.05, s * 0.13]), ...(glide ? [wing(s, [[0.1, 0.42, -0.34, 0.12], [1.1, 0.55, -0.3, 0.36], [1.7, 0.45, -0.22, 0.42]], coat), wing(s, [[0.3, -0.3, -0.52, 0.13], [1.1, -0.28, -0.5, 0.35], [1.7, -0.2, -0.42, 0.42]], dark), wing(s, [[1.7, 0.45, -0.42, 0.42], [2.4, 0.2, -0.4, 0.42], [2.85, -0.15, -0.38, 0.4]], dark)] : [tube([[0.35, y + 0.22, 0.12, s * 0.28], [-0.2, y + 0.26, 0.22, s * 0.27], [-1.0, y + 0.26, 0.03, s * 0.1]], coat, 6), tube([[-0.5, y + 0.2, 0.08, s * 0.3], [-1.02, y + 0.22, 0.02, s * 0.14]], dark, 4)])]),
  ];
}
/** The golden eagle that exists, in other colours, here with its catch. */
export function fishingEagle(catches: boolean): Part[] {
  const p = eagle({ ...AIR_COATS.eagle, coat: '#46352c', wings: '#5f493b', dark: '#2c2220', head: '#f8f4ea', tail: '#f8f4ea', bill: '#f0b32e' } as unknown as typeof AIR_COATS.eagle);
  if (!catches) return p;
  return [...p, ...both((s) => [tube([[-0.25, -0.2, 0.13, s * 0.17], [0, -0.55, 0.08, s * 0.14], [0.05, -0.8, 0.05, s * 0.07]], s > 0 ? '#46352c' : '#46352c', 5), ball(0.1, '#f0b32e', [0.05, -0.86, s * 0.07])]), ...moved(scaled(fish(FISH_LOOKS.trout), 1.5), 0.1, -1.05, 0)];
}

/* Fur. */
export function otter(pose: 'run' | 'up' | 'float'): Part[] {
  const coat = '#6d4a34', belly = '#c9a98a', nose = '#2a1c18', dark = '#573a29';
  const face = (x: number, y: number) => [ball(0.16, coat, [x, y, 0], [1.15, 0.9, 1.05], 1), ball(0.105, belly, [x + 0.12, y - 0.05, 0], [1, 0.8, 1.15], 1), ball(0.035, nose, [x + 0.22, y - 0.01, 0]), ...both((s) => [ball(0.024, EYE, [x + 0.12, y + 0.07, s * 0.09]), ball(0.04, dark, [x - 0.04, y + 0.12, s * 0.13])])];
  if (pose === 'up') return [
    tube([[-0.14, 0.16, 0.2], [-0.06, 0.45, 0.215], [0, 0.85, 0.16], [0.04, 1.1, 0.12]], coat, 7), tube([[0.04, 0.2, 0.14], [0.07, 0.5, 0.155], [0.07, 0.95, 0.11]], belly, 6), tube([[-0.18, 0.12, 0.11], [-0.5, 0.06, 0.08], [-1.0, 0.05, 0.02]], coat, 5), ...face(0.07, 1.2),
    ...both((s) => [tube([[0.06, 0.82, 0.06, s * 0.13], [0.22, 0.66, 0.05, s * 0.12], [0.3, 0.7, 0.035, s * 0.06]], dark, 4), tube([[-0.05, 0.12, 0.09, s * 0.14], [0.2, 0.05, 0.05, s * 0.16]], dark, 4)])];
  if (pose === 'float') return [ // on its back, with a fish on its belly
    tube([[-0.75, 0, 0.09], [-0.4, 0.02, 0.19], [0.1, 0.03, 0.21], [0.45, 0.07, 0.14]], coat, 7), tube([[-0.5, 0.1, 0.1], [0, 0.13, 0.15], [0.42, 0.14, 0.09]], belly, 6), tube([[-0.7, 0, 0.09], [-1.4, -0.02, 0.02]], coat, 5), ...turned(face(0, 0), 0.75).map((p) => moved([p], 0.56, 0.18, 0)[0]),
    ...both((s) => [tube([[0.28, 0.12, 0.05, s * 0.17], [0.18, 0.3, 0.04, s * 0.08]], dark, 4), ball(0.07, dark, [-0.7, 0.12, s * 0.14], [1, 1.3, 0.7])]), ...moved(scaled(fish(FISH_LOOKS.roach), 0.55), 0.14, 0.34, 0)];
  return [
    tube([[-0.62, 0.36, 0.1], [-0.38, 0.46, 0.18], [0, 0.42, 0.17], [0.34, 0.36, 0.16], [0.6, 0.5, 0.115]], coat, 7), tube([[-0.3, 0.33, 0.1], [0.3, 0.27, 0.12], [0.6, 0.42, 0.08]], belly, 5), tube([[-0.58, 0.38, 0.1], [-0.95, 0.24, 0.065], [-1.35, 0.2, 0.018]], coat, 5), ...face(0.72, 0.58),
    ...both((s) => [tube([[-0.42, 0.38, 0.1, s * 0.13], [-0.52, 0.03, 0.05, s * 0.15]], dark, 4), tube([[0.36, 0.32, 0.08, s * 0.12], [0.44, 0.03, 0.045, s * 0.14]], dark, 4)])];
}
export function beaver(): Part[] {
  const coat = '#7a4e30', dark = '#3b2c27';
  return [
    tube([[-0.62, 0.3, 0.13], [-0.35, 0.42, 0.34], [0.05, 0.42, 0.33], [0.4, 0.42, 0.21]], coat, 8), ball(0.22, coat, [0.52, 0.5, 0], [1.2, 0.95, 1], 1), ball(0.13, '#a0714c', [0.72, 0.44, 0], [0.9, 0.85, 1.1], 1), ball(0.045, dark, [0.84, 0.48, 0]), part(new THREE.BoxGeometry(0.03, 0.09, 0.08), '#e8963c', { at: [0.8, 0.34, 0] }),
    part(new THREE.CylinderGeometry(0.25, 0.2, 0.06, 7), dark, { scale: [1.8, 1, 0.85], at: [-0.98, 0.14, 0], rot: [0, 0, 0.12] }),
    ...both((s) => [ball(0.026, EYE, [0.66, 0.58, s * 0.14]), ball(0.05, dark, [0.42, 0.68, s * 0.15]), ball(0.13, dark, [-0.3, 0.08, s * 0.24], [1.6, 0.6, 1]), ball(0.08, dark, [0.32, 0.08, s * 0.16], [1.4, 0.7, 1])])];
}
export function lodge(): Part[] {
  const q = [part(new THREE.IcosahedronGeometry(1, 1), '#6b5239', { scale: [3.4, 2.1, 3], jitter: 0.12, vary: 0.3 })];
  for (let i = 0; i < 74; i++) { const a = i * 2.4, k = Math.sqrt((i + 1) / 74), x = Math.cos(a) * 3.3 * k, z = Math.sin(a) * 2.9 * k, y = 2.15 * Math.sqrt(Math.max(0, 1 - k * k)) + 0.05, b = a + 1.2 + (i % 5) * 0.4, l = 0.7 + (i % 4) * 0.3; q.push(tube([[x - Math.cos(b) * l, y - 0.12, 0.075, z - Math.sin(b) * l], [x + Math.cos(b) * l, y + 0.16, 0.045, z + Math.sin(b) * l]], ['#a78a63', '#8a6c4a', '#c9ae83', '#77593d'][i % 4], 4)); }
  return q;
}
export function seal(pup = false): Part[] {
  const coat = pup ? '#f6f3ec' : '#7f8993', dark = pup ? '#e2ddd4' : '#5c6670', belly = pup ? '#ffffff' : '#c3c8ca';
  return [
    tube([[-1.15, 0.2, 0.08], [-0.75, 0.26, 0.24], [-0.1, 0.36, 0.38], [0.45, 0.45, 0.33], [0.78, 0.7, 0.2], [0.95, 0.85, 0.17]], coat, 8), tube([[-0.8, 0.14, 0.14], [0, 0.2, 0.28], [0.55, 0.35, 0.25]], belly, 7), ball(0.21, coat, [1.0, 0.92, 0], [1.1, 0.95, 1], 1), ball(0.13, belly, [1.16, 0.86, 0], [0.9, 0.8, 1.2], 1), ball(0.04, '#26232a', [1.27, 0.91, 0]),
    ...both((s) => [ball(0.045, EYE, [1.13, 1.0, s * 0.12]), fin([[0.42, 0.32, s * 0.28], [0.3, 0.04, s * 0.72], [0.05, 0.04, s * 0.66], [0.15, 0.3, s * 0.3]], dark), fin([[-1.05, 0.22, 0], [-1.55, 0.3, s * 0.3], [-1.6, 0.18, s * 0.08]], dark), ...(pup ? [] : [[-0.5, 0.42, 0.18], [-0.1, 0.62, 0.2], [0.2, 0.7, 0.16], [0.35, 0.55, 0.28], [-0.3, 0.5, 0.24]].map(([x, y, z], i) => ball(0.055 + (i % 2) * 0.02, dark, [x, y, s * z])))]),
  ];
}
