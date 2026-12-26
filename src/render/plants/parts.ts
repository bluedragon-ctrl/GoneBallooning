import * as THREE from 'three';
import type { PlantShape } from '../../data/plants';
import { TAU } from '../../sim/math';
import { leaves, part, type Part, type PartOptions, type Triple } from '../geometry';

/*
 * What all plants are built from. A new plant is an entry in data/plants.ts, which gives it its name and all facts but its
 * looks, and a model in the file of its biome. It stands on y = 0, and its trunk starts below.
 */

/**
 * near is drawn up to 300 m away (small plants 230 m), mid up to 700 m, far beyond. A tree without mid is far from 400 m on. Plants are most of what is drawn, and near ones are drawn again
 * for each shadow zone, so facets count here. Facets inside other parts are left out by unseen(), which needs closed parts.
 * Without mid or far, near is used. The skill create-plant-or-animal says how many facets each may have.
 */
export interface PlantModel {
  near: Part[];
  mid?: Part[];
  far?: Part[];
}

export const cos = Math.cos, sin = Math.sin;
/** n of something in a circle, by angle. */
export const round = <T>(n: number, make: (a: number, i: number) => T) => Array.from({ length: n }, (_, i) => make((i / n) * TAU, i));

/** An upright cone with its middle at height y. */
export const cone = (r: number, h: number, y: number, c: string, sides: number, o: PartOptions) => part(new THREE.ConeGeometry(r, h, sides), c, { at: [0, y, 0], ...o });
export const ball = (r: number, detail: number, at: Triple, c = '#ffffff', scale?: Triple) =>
  part(new THREE.IcosahedronGeometry(r, detail), c, { at, scale, jitter: r * 0.09, vary: 0.16, id: r * 9 });
export const post = (a: number, b: number, h: number, c: string, at: Triple) => part(new THREE.CylinderGeometry(a, b, h, 5), c, { at });
/** A rough stone, the main part of rocks and boulders. */
export const stone = (c: string) => part(new THREE.IcosahedronGeometry(1, 1), c, { scale: [1.25, 0.92, 1], jitter: 0.2, id: 5, vary: 0.16 });

/** Darker leaves below, lighter ones above. */
export type Tones = readonly [low: string, mid: string, top: string];
/** The trunk of a tree from afar: three sides, open at both ends. */
export const farTrunk = (top: number, foot: number, h: number, c: string, at: Triple) => part(new THREE.CylinderGeometry(top, foot, h, 3, 1, true), c, { at });
/** From afar: a trunk of three sides and two tiers of leaves. Tens of thousands of these are drawn at once. */
export const farTree = (t: Tones, trunk: number, foot: string, low: readonly [y: number, wide: number, tall: number], up: readonly [y: number, wide: number, tall: number]) =>
  [farTrunk(trunk * 0.7, trunk, low[0], foot, [0, low[0] / 2, 0]), leaves([0, low[0], 0], low[1], low[2], t[0], 0), leaves([0, up[0], 0], up[1], up[2], t[2], 0)];

/**
 * What a plant casts its shadow with from 400 m on, and one with a mid version from 230 m on: 10 to 16 facets around the outline the balloon feels. Under a high sun the
 * shadow has as many corners as this has sides, so wide crowns get more. It is a little wider, as corners cover less than a circle.
 */
export function shadowShape({ top, wide, from, pointed, off = 0 }: PlantShape): Part {
  const tall = top - from, sides = wide > 3 ? 8 : 6, r = wide * (sides === 8 ? 1.05 : 1.1);
  const g = pointed ? new THREE.ConeGeometry(wide * 1.1, tall, 5) : new THREE.SphereGeometry(1, sides, 2).scale(r, tall * 0.55, r);
  return part(g, '#ffffff', { at: [off, (top + from) / 2, 0], vary: 0 });
}
