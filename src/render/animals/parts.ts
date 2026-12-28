import * as THREE from 'three';
import { merge, part, type Part, type Triple } from '../geometry';

export { tube } from '../geometry';

/*
 * What all animals are built from. A new animal is a function that returns a Shape, in the file of its kind (hoofed, beasts,
 * birds, shore, giants), its colours in data/coats.ts, a line in MAKERS in models.ts, and its species in data/animals.ts.
 */

/** How a model moves. What is left out is 0. */
export interface Moves {
  /** How far the head goes down to eat, radians. */
  eat?: number;
  /** How high it bounds when it runs, metres. */
  bound?: number;
  /** Stands upright on slopes instead of leaning with them. */
  upright?: boolean;
  /** How deep it lies in the water when it swims, metres at size 1, and how far it lifts its head there, radians. */
  draft?: number;
  lifts?: number;
}

/** Parts of an animal at size 1. It faces +x. The neck and legs turn around their own places. */
export interface Shape {
  body: Part[];
  neckAt?: Triple;
  /** Makes the neck and head shorter or longer. */
  tall?: number;
  neck?: Part[];
  /** Front pair first. The second kind of leg is the back one. */
  legs?: readonly { at: Triple; back: boolean }[];
  leg?: (back: boolean) => Part[];
  /** What shines at night, and the same for what moves with the head. */
  glow?: Part[];
  headGlow?: Part[];
  /** Where the light in the air around the head sits, from the neck. Without it in the middle of headGlow. */
  lightAt?: Triple;
  moves?: Moves;
}

/** Triangles given corner by corner, nine numbers each. */
function facets(corners: number[], color: string): Part {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners), 3));
  return part(g, color);
}
/** A flat fin through corners, seen from both sides. */
export function fin(corners: readonly Triple[], color: string): Part {
  const t: number[] = [];
  for (let i = 1; i < corners.length - 1; i++) for (const f of [[0, i, i + 1], [0, i + 1, i]]) for (const k of f) t.push(...corners[k]);
  return facets(t, color);
}
export const ball = (r: number, c: string, at: Triple, scale?: Triple, detail = 0, jitter = 0) => part(new THREE.IcosahedronGeometry(r, detail), c, { at, scale, jitter, id: at[0] * 7 });
/** The same parts for the left and the right side. */
export const both = (f: (z: number) => Part[]) => [-1, 1].flatMap(f);
export const EYE = '#20110f';
/** Four legs at height y, each pair given by x and half the distance between its legs. alike: the back ones look like the front ones. */
export const fourLegs = (y: number, front: readonly [number, number], back: readonly [number, number], alike = false): { at: Triple; back: boolean }[] =>
  [front, back].flatMap(([x, z], i) => [z, -z].map((side) => ({ at: [x, y, side] as Triple, back: !!i && !alike })));

/** Two wings that beat, made from one that spreads along +z from its shoulder. */
export function wingPair(wing: Part[] | THREE.BufferGeometry, [x, y, z]: Triple): THREE.Mesh[] {
  const g = Array.isArray(wing) ? merge(wing) : wing;
  return [1, -1].map((side) => {
    const m = new THREE.Mesh(g);
    m.position.set(x, y, side * z);
    m.scale.z = side;
    return m;
  });
}
/** Lifts both wings by this angle. */
export const beat = (wings: readonly THREE.Mesh[], up: number) => wings.forEach((m, i) => { m.rotation.x = i ? up : -up; });

/** A flat wing from the shoulder outwards: chords with [span, front x, back x, y]. Drawn from both sides. */
export function wing(s: number, chords: readonly (readonly [number, number, number, number])[], color: string): Part {
  const t: number[] = [], quad = (a: Triple, b: Triple, c: Triple, d: Triple) => { for (const f of [[a, b, c], [a, c, b], [a, c, d], [a, d, c]]) for (const v of f) t.push(...v); };
  for (let i = 1; i < chords.length; i++) {
    const [z0, f0, b0, y0] = chords[i - 1], [z1, f1, b1, y1] = chords[i];
    quad([f0, y0, s * z0], [f1, y1, s * z1], [b1, y1, s * z1], [b0, y0, s * z0]);
  }
  return facets(t, color);
}
