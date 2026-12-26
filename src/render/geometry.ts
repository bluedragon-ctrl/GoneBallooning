import * as THREE from 'three';
import { TAU } from '../sim/math';
import { mulberry } from '../sim/random';

export interface Part {
  pos: Float32Array;
  color: string;
  /** Difference in brightness between facets. */
  vary: number;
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
  /** See Part. Without it 0.1. */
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
  return { pos: p.array as Float32Array, color, vary: o.vary ?? 0.1 };
}

/** Moves parts, so that they turn around another place. */
export function moved(parts: Part[], x: number, y: number, z: number): Part[] {
  for (const { pos } of parts) for (let i = 0; i < pos.length; i += 3) {
    pos[i] += x;
    pos[i + 1] += y;
    pos[i + 2] += z;
  }
  return parts;
}

/**
 * Joins parts into one model and shades its facets. Each model starts the same sequence of shades, so a change in one never shows in another.
 * Facets marked in without, counted part after part, are left out; the others keep their shades.
 */
export function merge(parts: readonly Part[], without?: readonly boolean[]): THREE.BufferGeometry {
  const n = parts.reduce((a, b) => a + b.pos.length, 0) - 9 * (without?.filter(Boolean).length ?? 0), pos = new Float32Array(n), col = new Float32Array(n), c = new THREE.Color(), random = mulberry(11);
  let k = 0, facet = 0;
  for (const q of parts) {
    c.set(q.color);
    for (let from = 0; from < q.pos.length; from += 9) {
      const shade = 1 + (random() - 0.5) * q.vary;
      if (without?.[facet++]) continue;
      pos.set(q.pos.subarray(from, from + 9), k);
      for (let j = k; j < k + 9; j += 3) {
        col[j] = c.r * shade;
        col[j + 1] = c.g * shade;
        col[j + 2] = c.b * shade;
      }
      k += 9;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A cloud of leaves. */
export const leaves = (at: Triple, wide: number, tall: number, color: string, detail = 1): Part =>
  part(new THREE.IcosahedronGeometry(1, detail), color, { at, scale: [wide, tall, wide], jitter: 0.09, id: at[0] * 3 + at[1] + at[2] * 5, vary: 0.2 });

/**
 * Shells one inside another, so that a see-through light fades outwards. The more, the softer: a large light needs many.
 * One light of radius 1, or several in one mesh; tall below 1 flattens them.
 */
export function glowShells(n = 5, lights: readonly { x: number; y: number; z: number; r: number }[] = [{ x: 0, y: 0, z: 0, r: 1 }], tall = 1): THREE.BufferGeometry {
  const { pos: ball } = part(new THREE.IcosahedronGeometry(1, 2), '#ffffff'), pos = new Float32Array(ball.length * n * lights.length);
  let k = 0;
  for (const l of lights) for (let i = 0; i < n; i++) {
    const r = l.r * (0.2 + (0.8 * i) / (n - 1));
    for (let j = 0; j < ball.length; j += 3) {
      pos[k++] = l.x + ball[j] * r;
      pos[k++] = l.y + ball[j + 1] * r * tall;
      pos[k++] = l.z + ball[j + 2] * r;
    }
  }
  return merge([{ pos, color: '#ffffff', vary: 0 }]);
}

/** The surface through rings of corners, closed at both ends. */
export function skin(rings: readonly (readonly THREE.Vector3[])[]): THREE.BufferGeometry {
  const sides = rings[0].length;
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
  return skin(rings);
}

/** A coloured tube through rings; wide below 1 makes it narrow. */
export const tube = (path: readonly Ring[], c: string, sides = 6, wide = 1): Part => part(loft(path, sides), c, { scale: [1, 1, wide] });
