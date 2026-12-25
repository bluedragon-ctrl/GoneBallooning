import * as THREE from 'three';
import { landmarkKind, LANDMARKS, type Block, type Crown, type LandmarkId, type Light, type Stroke } from '../data/landmarks';
import { mix, TAU } from '../sim/math';
import { merge, part, type Part } from './geometry';

/** Always the same number from -1 to 1 for the same place in a model. */
const uneven = (...v: number[]) => {
  const q = Math.sin(v.reduce((sum, a, i) => sum + a * (12.9 + i * 31.7), 1)) * 43758.5;
  return (q - Math.floor(q)) * 2 - 1;
};

/** Rough or banded blocks are cut into layers about this high. */
const LAYER = 9;

function blockParts(b: Block, id: number): Part[] {
  const n = b.sides ?? 4, rough = b.rough ?? 0, layers = b.bands ? b.bands.length * (b.bands.length > 4 ? 1 : 2) : rough ? Math.max(1, Math.round((b.top - b.y) / LAYER)) : 1;
  const c = Math.cos(b.turn ?? 0), s = Math.sin(b.turn ?? 0);
  const rings = Array.from({ length: layers + 1 }, (_, i) => {
    const k = i / layers, y = mix(b.y, b.top, k), inner = i > 0 && i < layers;
    return Array.from({ length: n }, (_, j) => {
      const a = ((j + 0.5) / n) * TAU, wide = 1 + rough * uneven(id, i, j);
      const u = (b.sides ? Math.cos(a) : Math.SQRT2 * Math.cos(a)) * b.half[0] * mix(1, b.taper?.[0] ?? 1, k) * wide;
      const v = (b.sides ? Math.sin(a) : Math.SQRT2 * Math.sin(a)) * b.half[1] * mix(1, b.taper?.[1] ?? 1, k) * wide;
      return [
        b.x + (b.lean?.[0] ?? 0) * k + u * c + v * s,
        y + (inner ? rough * uneven(id, j, i, 7) * LAYER * 2 : 0),
        b.z + (b.lean?.[1] ?? 0) * k - u * s + v * c,
      ];
    });
  });
  const face = (points: number[][], color: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
    return part(g, color, { vary: rough ? 0.16 : 0.08 });
  };
  const out: Part[] = [];
  for (let i = 0; i < layers; i++) {
    const tris: number[][] = [], [A, B] = [rings[i], rings[i + 1]];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      tris.push(A[j], B[j], A[k], A[k], B[j], B[k]);
    }
    out.push(face(tris, b.bands ? b.bands[i % b.bands.length] : b.color));
  }
  for (const [r, up] of [[rings[0], false], [rings[layers], true]] as const) {
    const tris: number[][] = [];
    if (up && b.half[0] > 20 && b.sides) { // wide tops get smaller facets
      const mid = [0, 1, 2].map((q) => r.reduce((sum, p) => sum + p[q], 0) / n);
      const inner = r.map((p, j) => { const k = 0.58 + 0.14 * uneven(id, j, 3); return [mix(mid[0], p[0], k), p[1], mix(mid[2], p[2], k)]; });
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tris.push(r[j], inner[j], r[k], r[k], inner[j], inner[k], inner[j], mid, inner[k]);
      }
    } else for (let j = 1; j < n - 1; j++) tris.push(...(up ? [r[0], r[j + 1], r[j]] : [r[0], r[j], r[j + 1]]));
    out.push(face(tris, b.bands ? b.bands[up ? (layers - 1) % b.bands.length : 0] : b.color));
  }
  return out;
}

export const blocksGeometry = (blocks: readonly Block[], crowns: readonly Crown[] = []): THREE.BufferGeometry =>
  merge([
    ...blocks.flatMap(blockParts),
    ...crowns.map((c, i) => part(new THREE.IcosahedronGeometry(1, c.wide < 1.5 ? 1 : 2), c.color, { jitter: 0.07, id: i, vary: 0.17, scale: [c.wide, c.tall, c.wide], at: [c.x, c.y, c.z] })),
  ]);
const landmarkGeometry = (id: LandmarkId) => blocksGeometry(landmarkKind(id).blocks, landmarkKind(id).crowns);

/** One model per kind, shared by all landmarks of that kind. Never dispose these. */
export const LANDMARK_GEOMETRY = Object.fromEntries((Object.keys(LANDMARKS) as LandmarkId[]).map((id) => [id, landmarkGeometry(id)])) as Record<LandmarkId, THREE.BufferGeometry>;

/** The lights of one landmark as a single mesh: shells one inside another, so that each fades outwards. */
export const lightGeometry = (lights: readonly Light[], shells = 16) => merge(lights.flatMap((l) => Array.from({ length: shells }, (_, i) => {
  const r = l.r * mix(0.2, 1, i / (shells - 1));
  return part(new THREE.IcosahedronGeometry(1, 2), '#ffffff', { vary: 0, scale: [r, r * 0.6, r], at: [l.x, l.y, l.z] });
})));

/** A water wheel around the z axis. */
export const wheelGeometry = (radius: number) => {
  const parts: Part[] = [part(new THREE.CylinderGeometry(0.35, 0.35, 4, 7).rotateX(Math.PI / 2), '#5f4231')], n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, half = a + Math.PI / n;
    parts.push(part(new THREE.BoxGeometry(1.15, 0.14, 1.9).translate(radius * 0.94, 0, 0).rotateZ(a), '#a57b58'));
    for (const z of [-0.85, 0.85]) {
      parts.push(part(new THREE.BoxGeometry(0.4, radius * 0.51, 0.22).translate(radius * 0.9, 0, z).rotateZ(half), '#7d583f'));
      if (i % 2) parts.push(part(new THREE.BoxGeometry(radius * 0.9, 0.26, 0.2).translate(radius * 0.45, 0, z).rotateZ(half), '#93694a'));
    }
  }
  return merge(parts);
};

/** Strokes laid on the ground. height gives the ground at a place as the landmark sees it, above its foot; z runs down the slope. */
export function chalkGeometry(strokes: readonly Stroke[], height: (x: number, z: number) => number): THREE.BufferGeometry {
  const tris: number[][] = [], over = (u: number, up: number) => [u, height(u, -up), -up];
  /** Always facing up, also where a sharp bend folds the stroke over itself. */
  const face = (a: number[], b: number[], c: number[]) => tris.push(a, ...((b[2] - a[2]) * (c[0] - a[0]) > (b[0] - a[0]) * (c[2] - a[2]) ? [b, c] : [c, b]));
  for (const line of strokes) {
    const n = line.length * 5, points = new THREE.CatmullRomCurve3(line.map(([x, y, r]) => new THREE.Vector3(x, y, r))).getPoints(n);
    const rows = points.map((q, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, r = Math.max(0.25, q.z);
      return [-1, 0, 1].map((k) => over(q.x - ((b.y - a.y) / d) * r * k, q.y + ((b.x - a.x) / d) * r * k));
    });
    for (let i = 0; i < n; i++) for (const j of [0, 1]) {
      face(rows[i][j], rows[i][j + 1], rows[i + 1][j]);
      face(rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  return merge([part(g, '#f7f4ea', { vary: 0.03 })]);
}

/** Four sails around the z axis, seen from the front. */
export const sailGeometry = (length: number) => merge(Array.from({ length: 4 }, (_, i) => {
  const a = (i / 4) * TAU, at = (g: THREE.BufferGeometry) => g.rotateZ(a);
  return [
    part(at(new THREE.BoxGeometry(0.4, length, 0.35).translate(0, length / 2, 0)), '#6b4334'),
    part(at(new THREE.BoxGeometry(2.5, length * 0.76, 0.12).translate(1.3, length * 0.6, 0)), '#fff6e2'),
    part(at(new THREE.BoxGeometry(2.6, 0.22, 0.2).translate(1.3, length * 0.45, 0)), '#a87a55'),
    part(at(new THREE.BoxGeometry(2.6, 0.22, 0.2).translate(1.3, length * 0.75, 0)), '#a87a55'),
  ];
}).flat().concat(part(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 8).rotateX(Math.PI / 2), '#6b4334')));
