import * as THREE from 'three';
import type { Palette } from '../../data/coats';
import { part, type Part } from '../geometry';
import { ball, both, EYE, tube } from './parts';

type Point = readonly [x: number, y: number, z: number, r: number];
/** A tube that may turn any way along the ground, which loft() cannot. */
function creep(path: readonly Point[], sides: number, color: string, flat = 0.8): Part {
  const up = new THREE.Vector3(0, 1, 0), V = (p: Point) => new THREE.Vector3(p[0], p[1], p[2]);
  const rings = path.map((p, i) => {
    const t = V(path[Math.min(path.length - 1, i + 1)]).sub(V(path[Math.max(0, i - 1)])).normalize(), side = t.clone().cross(up).normalize(), top = side.clone().cross(t);
    return Array.from({ length: sides }, (_, j) => { const w = ((j + 0.5) / sides) * Math.PI * 2; return V(p).addScaledVector(top, Math.cos(w) * p[3] * flat).addScaledVector(side, Math.sin(w) * p[3]); });
  });
  const out: number[] = [], tri = (...v: THREE.Vector3[]) => v.forEach((a) => out.push(a.x, a.y, a.z));
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides, A = rings[i - 1], B = rings[i]; tri(A[j], A[k], B[j]); tri(A[k], B[k], B[j]); }
  const f = rings[0], l = rings[rings.length - 1];
  for (let j = 1; j < sides - 1; j++) { tri(f[0], f[j + 1], f[j]); tri(l[0], l[j], l[j + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  return part(g, color);
}
/** Places a snake's head at the end of its path: parts are written facing +x and turned to where it looks. */
function headed(parts: Part[], [x, y, z]: Point, turn: number, k = 1): Part[] {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) { const a = pos[i] * k, b = pos[i + 2] * k; pos[i] = x + a * c + b * s; pos[i + 1] = y + pos[i + 1] * k; pos[i + 2] = z - a * s + b * c; }
  return parts;
}
const viperHead = ({ coat, bands, belly, eyes, tongue }: Palette<'viper'>): Part[] => [
  tube([[-0.12, 0, 0.075], [0.04, 0.02, 0.15], [0.2, 0.015, 0.12], [0.36, -0.01, 0.055]], coat, 6, 1.1), tube([[-0.05, -0.05, 0.07], [0.2, -0.055, 0.09], [0.34, -0.045, 0.04]], belly, 5, 1.1),
  ...both((s) => [tube([[-0.1, 0.08, 0.03, s * 0.09], [0.14, 0.09, 0.035, s * 0.09]], bands, 4), ball(0.032, eyes, [0.2, 0.07, s * 0.115]), ball(0.017, EYE, [0.215, 0.075, s * 0.14]), tube([[0.36, -0.03, 0.008], [0.5, -0.03, 0.006, s * 0.02], [0.57, -0.02, 0.002, s * 0.07]], tongue, 3)]),
];
/** How far a viper crawls while one wave runs down its body. */
export const VIPER_WAVE = (3 * 2 * Math.PI) / 15;
/** Steppe viper, 3.4 m long: far larger than life, or it could not be seen from the balloon. phase moves the waves of its body. */
export function viper(colors: Palette<'viper'>, pose: 'crawl' | 'coil', phase = 0): Part[] {
  const crawl = pose === 'crawl', n = crawl ? 24 : 34;
  const wide = (k: number) => 0.02 + 0.115 * Math.min(1, k * 3.2) * (1 - 0.35 * Math.max(0, (k - 0.8) / 0.2));
  const at = (k: number): Point => {
    const r = wide(k);
    if (crawl) return [-1.5 + 3 * k, r * 0.8 + Math.max(0, k - 0.9) * 1.4, Math.sin(k * 15 + phase) * 0.36 * Math.min(1, k * 4) * (1 - 0.5 * k), r];
    const a = k * 15.5, q = 0.72 - 0.5 * k; // rings that rise towards the middle, the head on top
    return [Math.cos(a) * q, r * 0.8 + 0.34 * k * k + Math.max(0, k - 0.93) * 1.6, Math.sin(a) * q, r];
  };
  const path = Array.from({ length: n + 1 }, (_, i) => at(i / n)), last = path[n], before = path[n - 2];
  const zigzag = path.slice(2, -2).map(([x, y, z, r], i): Point => { const a = path[i + 1], b = path[i + 3], l = Math.hypot(b[0] - a[0], b[2] - a[2]), q = (i % 2 ? 1 : -1) * r * 0.36; return [x - ((b[2] - a[2]) / l) * q, y + r * 0.74, z + ((b[0] - a[0]) / l) * q, r * 0.32]; });
  return [creep(path, 5, colors.coat), creep(zigzag, 3, colors.bands, 0.5), ...headed(viperHead(colors), last, Math.atan2(before[2] - last[2], last[0] - before[0]))];
}

/** Length of the earth serpent without its head. */
export const SERPENT = 55;
/** An earth serpent, laid out straight: its neck ends at x = 0, its tail at -SERPENT. render/serpentView.ts bends it. Grass and stones cover its back. */
export function earthSerpent(): Part[] {
  const n = 64, wide = (k: number) => 0.15 + 1.75 * Math.min(1, k * 2.6) * (1 - 0.3 * Math.max(0, (k - 0.82) / 0.18));
  const at = (k: number): Point => { const r = wide(k); return [-SERPENT * (1 - k), r * 0.85 + 0.5 * Math.max(0, (k - 0.92) / 0.08), 0, r]; };
  const path = Array.from({ length: n + 1 }, (_, i) => at(i / n)), last = path[n];
  const parts = [creep(path, 8, '#a88f63', 0.85), creep(path.slice(3, -4).map(([x, y, z, r]) => [x, y + r * 0.42, z, r * 0.74] as Point), 7, '#9c9a58', 0.7), creep(path.slice(-14).map(([x, y, z, r]) => [x, y - r * 0.25, z, r * 0.84] as Point), 6, '#e0cda0', 0.8)];
  path.slice(8, -7).forEach(([x, y, z, r], i) => {
    const q = ((i * 7) % 5 - 2) * 0.2 * r, top = y + r * 0.86;
    if (i % 6 === 2) parts.push(part(new THREE.CylinderGeometry(0.45, 0.62, 0.55, 6), '#b6a28a', { at: [x, top + 0.1, z + q], jitter: 0.08, id: i }));
    else for (let j = 0; j < 3; j++) parts.push(part(new THREE.ConeGeometry(0.13, 1 + (j % 2) * 0.35, 3), ['#e2d9b8', '#c9bd80', '#a9a262'][(i + j) % 3], { rot: [0, i + j, 0.35], at: [x + (j - 1) * 0.4, top + 0.25, z + q + (j - 1) * 0.35] }));
  });
  parts.push(...headed([
    tube([[-0.9, 0, 1.25], [0.5, 0.15, 1.75], [2, 0.12, 1.5], [3.5, -0.1, 0.85], [4.2, -0.2, 0.45]], '#a88f63', 8, 1.12), tube([[-0.6, -0.55, 0.9], [2, -0.6, 1.15], [3.9, -0.5, 0.5]], '#e0cda0', 6, 1.12), tube([[-0.8, 0.75, 0.6], [0.6, 1.05, 0.9], [2, 0.85, 0.65]], '#9c9a58', 6),
    ...both((s) => [tube([[1.2, 1.15, 0.3, s * 1.1], [2, 1.2, 0.34, s * 1.15], [2.7, 0.8, 0.16, s * 1]], '#8a7550', 5), ball(0.32, '#ffcf6a', [2.15, 0.78, s * 1.25], undefined, 1), ball(0.17, EYE, [2.28, 0.8, s * 1.47]), ball(0.09, '#5f4c38', [3.85, 0.12, s * 0.35])]),
  ], last, 0));
  return parts;
}
