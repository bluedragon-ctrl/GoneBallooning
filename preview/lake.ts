import '../src/render/stage';
import * as THREE from 'three';
import { material } from '../src/render/stage';
import { merge, type Part } from '../src/render/geometry';
import * as W from './water';

/** Puts drafts into the running game, to see them through its real water: import it from the console of the dev server. */
const mesh = (p: Part[], dim = 1) => { const g = merge(p); if (dim < 1) { const c = g.attributes.color as THREE.BufferAttribute; for (let i = 0; i < c.array.length; i++) (c.array as Float32Array)[i] *= dim; } return new THREE.Mesh(g, material); };
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Kind = keyof typeof W.FISH;
/** A shoal: an oval cloud of fish that all swim the same way, a little spread. */
export function shoal(kind: Kind, long: number, n: number, wide: number, thin: number, way: number): THREE.Group {
  const g = new THREE.Group(), bright = kind === 'salmon', looks = [-0.1, 0, 0.1, 0.05].map((b, i) => mesh(W.bent(W.scaled(W.fish(W.FISH[kind], 5), long), b, long, i), i === 3 || bright ? 1 : 0.38).geometry); // dark backs, and a few that turn and flash
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()), x = Math.cos(a) * q * wide, z = Math.sin(a) * q * thin + Math.sin(x / wide * 2.2) * thin * 0.7, m = new THREE.Mesh(looks[i % 7 ? i % 3 : 3], material); if (i % 7 === 0) m.rotation.x = 0.9; m.position.set(x, -0.35 - rnd() * 1.2, z); m.rotation.y = (rnd() - 0.5) * 0.5 - Math.cos(x / wide * 2.2) * thin / wide * 0.9; m.scale.setScalar(0.8 + rnd() * 0.45); g.add(m); }
  g.rotation.y = way; return g;
}
export const single = (kind: Kind, long: number, bend = 0.1) => mesh(W.bent(W.scaled(W.fish(W.FISH[kind]), long), bend, long));
export const things = { longNeck: () => mesh(W.longNeck()), serpent: () => mesh(W.lakeSerpent()), catfish: () => mesh(W.giantCatfish(), 0.55), koi: () => mesh(W.giantKoi()), sturgeon: () => mesh(W.giantSturgeon(), 0.6) };
