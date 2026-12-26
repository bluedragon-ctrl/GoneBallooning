import * as THREE from 'three';
import { AIR_COATS } from '../src/data/coats';
import { moved, part, type Part, type Ring, type Triple } from '../src/render/geometry';
import { ball, both, EYE, tube, wing } from '../src/render/animals/parts';
import { eagle } from '../src/render/animals/birds';

/** Drafts of animals of lakes and rivers. They face +x, in metres. Those that swim have the water at y = 0. */

/** A flat fin through corners, seen from both sides. */
export function fin(corners: readonly Triple[], color: string): Part {
  const t: number[] = [];
  for (let i = 1; i < corners.length - 1; i++) for (const f of [[0, i, i + 1], [0, i + 1, i]]) for (const k of f) t.push(...corners[k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3));
  return part(g, color);
}
/** Bends a swimming body sideways, more towards the tail. long = length of the animal. */
export function bent(parts: Part[], by: number, long: number, phase = 0): Part[] {
  for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) { const k = 0.5 - pos[i] / long; pos[i + 2] += by * long * k * k * Math.sin(k * 3.4 + phase); }
  return parts;
}
const turned = (parts: Part[], a: number) => { for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1]; pos[i] = x * Math.cos(a) - y * Math.sin(a); pos[i + 1] = x * Math.sin(a) + y * Math.cos(a); } return parts; };
export const tilted = turned;

/* Fish. All from one recipe, 1 m long; the middle of the body is at 0. */
export interface Fish { back: string; side: string; belly: string; fins: string; /** Height and width of the body, half. */ tall: number; wide: number; /** Where it is thickest, 0 tail to 1 head. */ thick?: number; snout?: number; stripes?: string; dots?: string; whiskers?: boolean; fork?: number; dorsal?: readonly [from: number, to: number, high: number]; plates?: string }
export const FISH = {
  bleak: { back: '#5f8f96', side: '#d9e6e6', belly: '#f4f6f2', fins: '#a9bcbc', tall: 0.105, wide: 0.6, fork: 0.12 },
  roach: { back: '#55706a', side: '#c4cfc6', belly: '#f0efe4', fins: '#e0573a', tall: 0.15, wide: 0.52, fork: 0.11 },
  perch: { back: '#4f6a3a', side: '#b3b565', belly: '#f1ecce', fins: '#ea6a34', tall: 0.155, wide: 0.55, stripes: '#33472c', dorsal: [0.42, 0.72, 0.13] },
  trout: { back: '#6b6a3c', side: '#cfa961', belly: '#f4e6bd', fins: '#b9713a', tall: 0.12, wide: 0.66, dots: '#c5402f' },
  salmon: { back: '#8f3230', side: '#d2503f', belly: '#eec0a4', fins: '#8b4a3a', tall: 0.13, wide: 0.6, fork: 0.06 },
  carp: { back: '#6f5a30', side: '#c0984a', belly: '#ecd9a0', fins: '#a86a36', tall: 0.17, wide: 0.7, dorsal: [0.3, 0.66, 0.1], fork: 0.1 },
  pike: { back: '#4a5c34', side: '#8a9a50', belly: '#eee8c4', fins: '#b06a3a', tall: 0.085, wide: 0.8, thick: 0.5, snout: 0.1, dots: '#d6d692', dorsal: [0.16, 0.27, 0.1] },
  sturgeon: { back: '#4d5560', side: '#7d8790', belly: '#e6e2d6', fins: '#5b636c', tall: 0.08, wide: 1, thick: 0.62, snout: 0.12, plates: '#c9cdc6', dorsal: [0.14, 0.24, 0.07] },
  catfish: { back: '#3f433c', side: '#5d6152', belly: '#d9cfae', fins: '#474a40', tall: 0.1, wide: 1.25, thick: 0.76, dots: '#75795f', whiskers: true, fork: 0, dorsal: [0.62, 0.68, 0.07] },
  koi: { back: '#f3ead9', side: '#f8f3e8', belly: '#ffffff', fins: '#fbf4e6', tall: 0.15, wide: 0.85, dorsal: [0.32, 0.68, 0.12], fork: 0.16, whiskers: true },
} satisfies Record<string, Fish>;
export function fish(f: Fish, detail = 8): Part[] {
  const T = f.tall, peak = f.thick ?? 0.64, snout = f.snout ?? 0, n = detail;
  const r = (k: number) => k < peak ? T * (0.17 + 0.83 * Math.sin((k / peak) * Math.PI / 2) ** 1.25) : T * Math.max(snout ? 0.3 : 0.2, Math.cos(((k - peak) / (1.04 - peak)) * Math.PI / 2) ** (snout ? 1 : 0.62));
  const line = (y: number, q: number, from = 0, to = 1): Ring[] => Array.from({ length: n + 1 }, (_, i) => { const k = from + ((to - from) * i) / n; return [-0.38 + 0.88 * k, y * r(k), r(k) * q]; });
  const at = (k: number) => -0.38 + 0.88 * k, fk = f.fork ?? 0.05, w = f.wide;
  const parts = [
    tube(line(0, 1), f.side, 8, w), tube(line(0.4, 0.68, 0.02, 0.97), f.back, 8, w * 1.12), tube(line(-0.42, 0.66, 0.05, 0.95), f.belly, 8, w * 1.08),
    fin([[-0.35, T * 0.16, 0], [-0.53, T * 1.15, 0], [-0.5 + fk * 0.6, 0, 0], [-0.53, -T * 1.15, 0], [-0.35, -T * 0.16, 0]], f.fins),
  ];
  const [a, b, high] = f.dorsal ?? [0.42, 0.58, 0.075];
  parts.push(fin([[at(b), r(b) * 0.9, 0], [at(b) - 0.05, r(b) + high, 0], [at(a) - 0.02, r(a) + high * 0.55, 0], [at(a), r(a) * 0.85, 0]], f.fins), fin([[at(0.33), -r(0.33) * 0.8, 0], [at(0.27), -r(0.3) - 0.06, 0], [at(0.18), -r(0.2) * 0.8, 0]], f.fins));
  parts.push(...both((s) => [
    fin([[at(0.76), -T * 0.25, s * r(0.76) * w * 0.8], [at(0.7), -T * 0.55, s * (r(0.7) * w + 0.1)], [at(0.6), -T * 0.6, s * (r(0.6) * w + 0.075)], [at(0.68), -T * 0.3, s * r(0.7) * w * 0.8]], f.fins),
    fin([[at(0.5), -T * 0.7, s * r(0.5) * w * 0.5], [at(0.42), -T * 1.05, s * r(0.5) * w], [at(0.4), -T * 0.7, s * r(0.4) * w * 0.5]], f.fins),
    ball(0.016, EYE, [at(0.93), r(0.93) * 0.35, s * r(0.93) * w * 0.86]),
    ...(f.whiskers ? [tube([[at(0.98), 0, 0.008, s * r(0.97) * w * 0.7], [at(1.08), -0.01, 0.006, s * 0.13], [at(1.05), -0.02, 0.002, s * 0.24]], f.fins, 3)] : []),
    ...(f.stripes ? [0.36, 0.48, 0.6, 0.72].map((k) => tube([[at(k), r(k) * 0.98, 0.018, s * r(k) * w * 0.35], [at(k) + 0.01, r(k) * 0.35, 0.022, s * r(k) * w * 0.96], [at(k), -r(k) * 0.3, 0.006, s * r(k) * w * 0.97]], f.stripes!, 4)) : []),
    ...(f.dots ? [0.24, 0.33, 0.42, 0.52, 0.61, 0.7].flatMap((k, i) => [ball(0.014 + (i % 3) * 0.003, f.dots!, [at(k), r(k) * (i % 2 ? 0.25 : 0.62), s * r(k) * w * (i % 2 ? 0.96 : 0.76)]), ball(0.012, f.dots!, [at(k) + 0.04, r(k) * 0.92, s * r(k) * w * 0.32])]) : []),
    ...(f.plates ? [0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((k) => part(new THREE.OctahedronGeometry(0.02), f.plates!, { at: [at(k), r(k) * 0.2, s * r(k) * w * 0.98], scale: [1.4, 1, 0.6] })) : []),
  ]));
  if (f.plates) for (const k of [0.32, 0.42, 0.52, 0.62, 0.72, 0.82]) parts.push(part(new THREE.OctahedronGeometry(0.024), f.plates, { at: [at(k), r(k) * 1.05, 0], scale: [1.4, 0.9, 0.7] }));
  return parts;
}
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
  return [...p, ...both((s) => [tube([[-0.25, -0.2, 0.13, s * 0.17], [0, -0.55, 0.08, s * 0.14], [0.05, -0.8, 0.05, s * 0.07]], s > 0 ? '#46352c' : '#46352c', 5), ball(0.1, '#f0b32e', [0.05, -0.86, s * 0.07])]), ...moved(bent(scaled(fish(FISH.trout), 1.5), 0.12, 1.5), 0.1, -1.05, 0)];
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
    ...both((s) => [tube([[0.28, 0.12, 0.05, s * 0.17], [0.18, 0.3, 0.04, s * 0.08]], dark, 4), ball(0.07, dark, [-0.7, 0.12, s * 0.14], [1, 1.3, 0.7])]), ...moved(scaled(fish(FISH.roach), 0.55), 0.14, 0.34, 0)];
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

/* Wonders. */
/** The one of the old photograph: a long neck, a broad back with humps and four flippers. About 27 m long, its head 8.5 m above the water. */
export function longNeck(): Part[] {
  const coat = '#4b625c', dark = '#394c49', belly = '#a9b294', moss = '#6f8250';
  const neck: Ring[] = [[5, -0.6, 2.0], [7, 0.6, 1.5], [8.6, 2.6, 1.05], [9.3, 5, 0.8], [9.4, 7, 0.68], [10, 8.3, 0.66], [10.9, 8.7, 0.6]];
  return [
    tube([[-15.5, -1.2, 0.08], [-12.5, -1.0, 0.42], [-9, -0.8, 1.1], [-5.5, -1.3, 1.9], [-1, -1.5, 2.7], [3, -1.3, 2.6], [6.2, -0.4, 1.7]], coat, 10, 1.12), tube(neck, coat, 9), tube(neck.map(([x, y, r]): Ring => [x + r * 0.34, y - r * 0.12, r * 0.78]), belly, 8, 0.8),
    tube(Array.from({ length: 25 }, (_, i): Ring => { const x = -13.5 + i * 0.75, q = (at: number, wide: number, high: number) => high * Math.exp(-(((x - at) / wide) ** 2)); return [x, -0.9, 0.35 + q(0.4, 3.4, 3.3) + q(-5.9, 1.9, 2.35) + q(-10.3, 1.5, 1.35)]; }), coat, 9, 0.85),
    tube([[10.6, 8.75, 0.72], [11.6, 8.7, 0.7], [12.6, 8.4, 0.5], [13.2, 8.25, 0.36]], coat, 8, 0.92), tube([[11, 8.35, 0.5], [13.1, 8.05, 0.28]], belly, 6), ball(0.1, dark, [13.42, 8.42, 0.17]), ball(0.1, dark, [13.42, 8.42, -0.17]),
    ...[[0.1, 2.5, 0.6], [1.3, 2.4, -0.5], [0.7, 2.55, 0.1], [-1.0, 2.25, -0.3], [-5.6, 1.52, 0.2], [-6.3, 1.45, -0.3], [-5.2, 1.35, -0.4]].map(([x, y, z], i) => ball(0.42 + (i % 3) * 0.1, i % 3 ? moss : dark, [x, y, z], [1.5, 0.3, 1.1])),
    ...[[7.2, 2.25], [8.15, 4.1], [8.55, 6], [9.0, 7.7]].map(([x, y]) => part(new THREE.ConeGeometry(0.28, 0.75, 4), dark, { rot: [0, 0, 0.9], at: [x, y, 0], scale: [1, 1, 0.5] })),
    ...both((s) => [ball(0.24, '#f0d27a', [11.55, 9.05, s * 0.52], undefined, 1), ball(0.14, EYE, [11.68, 9.08, s * 0.66]), tube([[10.9, 9.2, 0.13, s * 0.35], [10.5, 9.9, 0.1, s * 0.5], [10.6, 10.1, 0.13, s * 0.52]], dark, 5),
      wing(s, [[2.0, 4.2, 1.6, -1.6], [5, 3.6, 1.6, -2.3], [7.2, 1.6, 0.6, -2.9]], dark), wing(s, [[1.6, -4.5, -6.6, -1.4], [4, -5.6, -7.2, -2], [5.6, -7.4, -8.2, -2.5]], dark)]),
  ];
}
/** A long snake of the deep: coils rise one behind the other. About 42 m long. */
export function lakeSerpent(): Part[] {
  const coat = '#2f6d72', belly = '#e0d5a0', crest = '#d9824a', n = 72;
  const at = (k: number): Triple => { const x = -24 + 34 * k; const e = Math.max(0, Math.min(1, (k - 0.7) / 0.3)), up = e * e * (3 - 2 * e), wave = -1.4 + 3.8 * Math.sin(k * 20.5 - 1.1) * Math.min(1, k * 2.4); return [x - up * 1.5, wave * (1 - up) + 8.2 * up, Math.sin(k * 7) * 2.2]; };
  const r = (k: number) => 0.12 + 1.15 * Math.sin(Math.min(1, k * 1.7) * Math.PI / 2) * (k > 0.8 ? 1 - (k - 0.8) * 1.7 : 1);
  const spine = Array.from({ length: n + 1 }, (_, i): Ring => { const [x, y, z] = at(i / n); return [x, y, r(i / n), z]; }), [hx, hy, hz] = at(1);
  const parts = [tube(spine, coat, 8), tube(spine.map(([x, y, q, z], i): Ring => { const k = i / n; return [x + (k > 0.84 ? q! * 0.36 : 0), y - (k > 0.84 ? 0.1 : q! * 0.36), q! * 0.76, z]; }), belly, 7)];
  for (let i = 2; i < n; i += 1) { const k = i / n, [x, y, z] = at(k), [x1, y1] = at(Math.min(1, k + 0.012)), q = r(k), a = Math.atan2(y1 - y, x1 - x), h = 0.35 + q * 0.75, nx = -Math.sin(a), ny = Math.cos(a), c = Math.cos(a), s = Math.sin(a); parts.push(fin([[x - c * 0.35 + nx * q * 0.8, y - s * 0.35 + ny * q * 0.8, z], [x - c * 0.55 + nx * (q + h), y - s * 0.55 + ny * (q + h), z], [x + c * 0.35 + nx * q * 0.8, y + s * 0.35 + ny * q * 0.8, z]], crest)); }
  parts.push(tube([[hx - 0.3, hy - 0.3, 0.9, hz], [hx + 0.8, hy + 0.2, 1.05, hz], [hx + 2.2, hy, 0.75, hz], [hx + 3.4, hy - 0.35, 0.42, hz]], coat, 8, 1), tube([[hx + 0.7, hy - 0.5, 0.7, hz], [hx + 3.3, hy - 0.75, 0.32, hz]], belly, 7),
    ...both((s) => [ball(0.27, '#ffd65c', [hx + 1.35, hy + 0.65, hz + s * 0.72], undefined, 1), ball(0.15, EYE, [hx + 1.52, hy + 0.68, hz + s * 0.86]), fin([[hx + 0.5, hy + 0.7, hz + s * 0.8], [hx - 1.6, hy + 2.2, hz + s * 2.2], [hx - 1.5, hy + 0.6, hz + s * 2.5], [hx - 1.0, hy - 0.9, hz + s * 1.9], [hx + 0.4, hy - 0.4, hz + s * 0.8]], crest), tube([[hx + 0.6, hy + 0.9, 0.2, hz + s * 0.45], [hx - 0.3, hy + 2.1, 0.13, hz + s * 0.7], [hx - 1.4, hy + 2.7, 0.02, hz + s * 0.75]], belly, 5)]));
  return parts;
}
/** Giant fish, by length in metres. */
export function giantCatfish(long = 26): Part[] {
  const p = scaled(bent(fish(FISH.catfish, 14), 0.16, 1), long);
  for (let i = 0; i < 26; i++) { const k = 0.25 + (i / 26) * 0.62; p.push(ball(0.35 + (i % 4) * 0.16, ['#6f8250', '#59693f', '#8a9460'][i % 3], [(-0.38 + 0.88 * k) * long, 0.093 * long * (k < 0.3 ? 0.8 : 1), Math.sin(i * 2.4) * long * 0.06 + long * 0.16 * (0.5 - (-0.38 + 0.88 * k)) ** 2 * Math.sin((0.88 - 0.88 * k) * 3.4)], [1.4, 0.35, 1.1])); }
  return p;
}
export function giantKoi(long = 24): Part[] {
  const f = FISH.koi, p = fish(f, 14), red = '#ec6a35';
  for (const [k, y, z, s] of [[0.86, 0.75, 0, 0.075], [0.62, 0.86, 0.02, 0.1], [0.5, 0.8, -0.05, 0.06], [0.3, 0.62, 0.01, 0.07], [0.14, 0.4, 0, 0.04]] as const) p.push(ball(s, red, [-0.38 + 0.88 * k, f.tall * y * 0.86, z], [1.5, 0.45, 1.05], 1));
  p.push(...both((s) => [fin([[0.29, -0.03, s * 0.1], [0.2, -0.05, s * 0.36], [0.02, -0.07, s * 0.34], [0.12, -0.04, s * 0.1]], f.fins), fin([[0, -0.08, s * 0.08], [-0.12, -0.12, s * 0.22], [-0.2, -0.1, s * 0.1]], f.fins), fin([[-0.34, 0, 0], [-0.62, 0.02, s * 0.2], [-0.74, 0.0, s * 0.1], [-0.52, 0, 0]], f.fins)]));
  return scaled(bent(p, 0.14, 1), long);
}
export const giantSturgeon = (long = 28): Part[] => scaled(bent(fish(FISH.sturgeon, 14), 0.15, 1), long);
