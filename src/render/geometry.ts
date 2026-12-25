import * as THREE from 'three';
import { TAU } from '../sim/math';
import { mulberry } from '../sim/random';

/** Fixed sequence for the small colour differences of models. */
export const modelRandom = mulberry(11);

export interface Part {
  pos: Float32Array;
  col: Float32Array;
}

export type Triple = readonly [number, number, number];

export interface PartOptions {
  at?: Triple;
  rot?: Triple;
  scale?: Triple;
  /** Moves corners by up to this much. */
  jitter?: number;
  /** Gives equal shapes a different jitter. */
  id?: number;
  /** Difference in brightness between facets. */
  vary?: number;
}

/** One coloured, flat-shaded piece of a model. Pieces are merged into one mesh. */
export function part(geo: THREE.BufferGeometry, color: string, o: PartOptions = {}): Part {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position as THREE.BufferAttribute;
  if (o.jitter) {
    const amount = o.jitter, id = o.id ?? 0;
    for (let i = 0; i < p.count; i++) { // same corner, same offset: no cracks
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = (k: number) => {
        const q = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + k + id) * 43758.5;
        return (q - Math.floor(q) - 0.5) * 2 * amount;
      };
      p.setXYZ(i, x + n(1), y + n(2), z + n(3));
    }
  }
  if (o.scale) g.scale(...o.scale);
  if (o.rot) {
    g.rotateX(o.rot[0]);
    g.rotateY(o.rot[1]);
    g.rotateZ(o.rot[2]);
  }
  if (o.at) g.translate(...o.at);
  const col = new Float32Array(p.count * 3), c = new THREE.Color(color), vary = o.vary ?? 0.1;
  for (let i = 0; i < p.count; i += 3) {
    const k = 1 + (modelRandom() - 0.5) * vary;
    for (let j = 0; j < 3; j++) col.set([c.r * k, c.g * k, c.b * k], (i + j) * 3);
  }
  return { pos: p.array as Float32Array, col };
}

export function merge(parts: readonly Part[]): THREE.BufferGeometry {
  const n = parts.reduce((a, b) => a + b.pos.length, 0), pos = new Float32Array(n), col = new Float32Array(n);
  let k = 0;
  for (const q of parts) {
    pos.set(q.pos, k);
    col.set(q.col, k);
    k += q.pos.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Shells one inside another, so that a see-through light fades outwards. Radius 1. The more, the softer: a large light needs many. */
export const glowShells = (n = 5) => merge(Array.from({ length: n }, (_, i) => 0.2 + (0.8 * i) / (n - 1)).map((r) => part(new THREE.IcosahedronGeometry(r, 2), '#ffffff', { vary: 0 })));

/** x, y, radius, then optionally z and a factor for the width. */
export type Ring = readonly [number, number, number, number?, number?];

/** A tube through rings, used for bodies, necks, legs and ropes. */
export function loft(path: readonly Ring[], sides = 6): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const rings = path.map((q, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const t = V(b[0] - a[0], b[1] - a[1], (b[3] ?? 0) - (a[3] ?? 0)).normalize();
    const side = V(0, 0, 1).addScaledVector(t, -t.z).normalize(), up = V(0, 0, 0).crossVectors(side, t);
    return Array.from({ length: sides }, (_, j) => {
      const w = ((j + 0.5) / sides) * TAU;
      return V(q[0], q[1], q[3] ?? 0).addScaledVector(up, Math.cos(w) * q[2]).addScaledVector(side, Math.sin(w) * q[2] * (q[4] ?? 1));
    });
  });
  const out: number[] = [];
  const tri = (...v: THREE.Vector3[]) => v.forEach((a) => out.push(a.x, a.y, a.z));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides, A = rings[i], B = rings[i + 1];
    tri(A[j], A[k], B[j]);
    tri(A[k], B[k], B[j]);
  }
  const f = rings[0], l = rings[rings.length - 1];
  for (let j = 1; j < sides - 1; j++) {
    tri(f[0], f[j + 1], f[j]);
    tri(l[0], l[j], l[j + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  return g;
}
