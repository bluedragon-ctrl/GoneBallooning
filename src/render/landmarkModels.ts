import * as THREE from 'three';
import { landmarkKind, LANDMARKS, type Block, type LandmarkId } from '../data/landmarks';
import { mix } from '../sim/math';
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
      const a = ((j + 0.5) / n) * Math.PI * 2, wide = 1 + rough * uneven(id, i, j);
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

export function landmarkGeometry(id: LandmarkId): THREE.BufferGeometry {
  const { blocks, crowns } = landmarkKind(id);
  return merge([
    ...blocks.flatMap(blockParts),
    ...(crowns ?? []).map((c, i) => part(new THREE.IcosahedronGeometry(1, 2), c.color, { jitter: 0.07, id: i, vary: 0.17, scale: [c.wide, c.tall, c.wide], at: [c.x, c.y, c.z] })),
  ]);
}

/** One model per kind, shared by all landmarks of that kind. Never dispose these. */
export const LANDMARK_GEOMETRY = Object.fromEntries((Object.keys(LANDMARKS) as LandmarkId[]).map((id) => [id, landmarkGeometry(id)])) as Record<LandmarkId, THREE.BufferGeometry>;

/** Four sails around the z axis, seen from the front. */
export const sailGeometry = (length: number) => merge(Array.from({ length: 4 }, (_, i) => {
  const a = (i / 4) * Math.PI * 2, at = (g: THREE.BufferGeometry) => g.rotateZ(a);
  return [
    part(at(new THREE.BoxGeometry(0.4, length, 0.35).translate(0, length / 2, 0)), '#6b4334'),
    part(at(new THREE.BoxGeometry(2.5, length * 0.76, 0.12).translate(1.3, length * 0.6, 0)), '#fff6e2'),
    part(at(new THREE.BoxGeometry(2.6, 0.22, 0.2).translate(1.3, length * 0.45, 0)), '#a87a55'),
    part(at(new THREE.BoxGeometry(2.6, 0.22, 0.2).translate(1.3, length * 0.75, 0)), '#a87a55'),
  ];
}).flat().concat(part(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 8).rotateX(Math.PI / 2), '#6b4334')));
