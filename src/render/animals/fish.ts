import * as THREE from 'three';
import { FISH_LOOKS, type Fish } from '../../data/fishLooks';
import { part, type Part, type Ring, type Triple } from '../geometry';
import { ball, both, EYE, tube } from './parts';

/* Fish are 1 m long, face +x and have the middle of their body at 0. fishView.ts makes them swim. */

/** A flat fin through corners, seen from both sides. */
function fin(corners: readonly Triple[], color: string): Part {
  const t: number[] = [];
  for (let i = 1; i < corners.length - 1; i++) for (const f of [[0, i, i + 1], [0, i + 1, i]]) for (const k of f) t.push(...corners[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3));
  return part(g, color);
}

/** From the root of the tail, 0, to the snout, 1. */
const at = (k: number) => -0.38 + 0.88 * k;

/** rings along the body. plain: without what nobody sees on a small fish in a shoal. */
export function fish(f: Fish, rings = 8, plain = false): Part[] {
  const { tall: T, wide: w, thick: peak = 0.64, snout, fork = 0.05 } = f, sides = plain ? 6 : 8;
  const r = (k: number) => k < peak ? T * (0.17 + 0.83 * Math.sin((k / peak) * (Math.PI / 2)) ** 1.25) : T * Math.max(snout ? 0.3 : 0.2, Math.cos(((k - peak) / (1.04 - peak)) * (Math.PI / 2)) ** (snout ? 1 : 0.62));
  const line = (y: number, q: number, from = 0, to = 1): Ring[] => Array.from({ length: rings + 1 }, (_, i) => {
    const k = from + ((to - from) * i) / rings;
    return [at(k), y * r(k), r(k) * q];
  });
  const parts = [
    tube(line(0, 1), f.side, sides, w), tube(line(0.4, 0.68, 0.02, 0.97), f.back, sides, w * 1.12),
    fin([[-0.35, T * 0.16, 0], [-0.53, T * 1.15, 0], [-0.5 + fork * 0.6, 0, 0], [-0.53, -T * 1.15, 0], [-0.35, -T * 0.16, 0]], f.fins),
  ];
  const [a, b, high] = f.dorsal ?? [0.42, 0.58, 0.075];
  parts.push(fin([[at(b), r(b) * 0.9, 0], [at(b) - 0.05, r(b) + high, 0], [at(a) - 0.02, r(a) + high * 0.55, 0], [at(a), r(a) * 0.85, 0]], f.fins));
  parts.push(...both((s) => [fin([[at(0.76), -T * 0.25, s * r(0.76) * w * 0.8], [at(0.7), -T * 0.55, s * (r(0.7) * w + 0.1)], [at(0.6), -T * 0.6, s * (r(0.6) * w + 0.075)], [at(0.68), -T * 0.3, s * r(0.7) * w * 0.8]], f.fins)]));
  if (plain) return parts;
  parts.push(tube(line(-0.42, 0.66, 0.05, 0.95), f.belly, sides, w * 1.08), fin([[at(0.33), -r(0.33) * 0.8, 0], [at(0.27), -r(0.3) - 0.06, 0], [at(0.18), -r(0.2) * 0.8, 0]], f.fins));
  parts.push(...both((s) => [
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

/** An old catfish with moss on its back. Its species makes it 26 m long. */
export const oldCatfish = (): Part[] => [...fish(FISH_LOOKS.catfish, 14), ...Array.from({ length: 26 }, (_, i) => {
  const k = 0.25 + (i / 26) * 0.62;
  return ball(0.0135 + (i % 4) * 0.006, ['#6f8250', '#59693f', '#8a9460'][i % 3], [at(k), 0.093 * (k < 0.3 ? 0.8 : 1), Math.sin(i * 2.4) * 0.06], [1.4, 0.35, 1.1]);
})];

/** White with orange patches, and fins like veils. */
export function giantKoi(): Part[] {
  const f = FISH_LOOKS.koi;
  return [
    ...fish(f, 14),
    ...([[0.86, 0.75, 0, 0.075], [0.62, 0.86, 0.02, 0.1], [0.5, 0.8, -0.05, 0.06], [0.3, 0.62, 0.01, 0.07], [0.14, 0.4, 0, 0.04]] as const).map(([k, y, z, s]) => ball(s, '#ec6a35', [at(k), f.tall * y * 0.86, z], [1.5, 0.45, 1.05], 1)),
    ...both((s) => [
      fin([[0.29, -0.03, s * 0.1], [0.2, -0.05, s * 0.36], [0.02, -0.07, s * 0.34], [0.12, -0.04, s * 0.1]], f.fins), fin([[0, -0.08, s * 0.08], [-0.12, -0.12, s * 0.22], [-0.2, -0.1, s * 0.1]], f.fins),
      fin([[-0.34, 0, 0], [-0.62, 0.02, s * 0.2], [-0.74, 0, s * 0.1], [-0.52, 0, 0]], f.fins),
    ]),
  ];
}
