import * as THREE from 'three';
import { leaves, moved, part, type Part, type Ring, type Triple } from '../geometry';
import { ball, both, EYE, tube, type Shape } from './parts';

/*
 * The lantern beast of the Marshes, legendary: huge and flat, it lies in its pool like an island and holds a light on a
 * stalk before its mouth. 23 m long. It is only met at night, so its colours are lighter towards the light.
 */
const SKIN = '#728b60', DARK = '#4c5f48', LIT = '#98bd86', PALE = '#b9bd8e', MOSS = ['#6d8a3c', '#587537', '#859a48'], BARK = '#8b7b70', TOOTH = '#f2ecd2';
/** Its water line, metres above its lowest point, when it is awake. */
export const AFLOAT = 2.4;
/** Where the upper jaw turns, from the water line. */
const HINGE: Triple = [1.4, 2, 0];

const wide = (path: Ring[], c: string, k: number) => tube(path, c, 9, k);
const cone = (at: Triple, r: number, long: number, c: string, rot: Triple = [0, 0, 0], sides = 4) => part(new THREE.ConeGeometry(r, long, sides), c, { at, rot });
const sprout = (x: number, y: number, z: number, long: number, n = 6) => Array.from({ length: n }, (_, i) =>
  cone([x + Math.cos(i * 2.4) * 0.4, y + long * 0.45, z + Math.sin(i * 2.4) * 0.4], 0.09, long * (0.7 + (i % 3) * 0.2), ['#a3a552', '#b59b55', '#7f9148'][i % 3], [Math.sin(i * 2.4) * 0.2, 0, -Math.cos(i * 2.4) * 0.2]));

const LAMP: Triple = [10.6, 6.2, 0];
/** The light, from where the neck turns. The light in the air is put here: around the lamp, not between it and the eyes. */
const LAMP_AT: Triple = [LAMP[0] - HINGE[0], LAMP[1] - HINGE[1], 0];

/** neck: the upper jaw with the stalk. headGlow: the light and the eyes. */
export function lanternMaw(): Shape {
  const body = [
    wide([[-14, -0.3, 0.2], [-11, 0, 0.9], [-7.5, 0.5, 2], [-3.5, 1, 3.3], [0.5, 1.2, 3.6], [3, 1.1, 2.7]], SKIN, 1.35),
    wide([[1.5, 0, 1.4], [4.5, -0.1, 1.45], [7.4, 0.1, 1.05], [8.7, 0.3, 0.5]], DARK, 2.4), ball(1.6, '#6e2f34', [3.4, 1.7, 0], [1.1, 0.95, 1.9], 1), tube([[3.4, 1.5, 0.7], [6, 1.45, 0.65], [7.4, 1.6, 0.3]], '#b85a5c', 6, 1.7),
    ...both((s) => [
      ...([[5, 3.05], [6.2, 2.6], [7.3, 2], [8.2, 1.05]] as const).map(([x, z], i) => cone([x, 1.55, s * z], 0.23, 1.3 - (i % 2) * 0.4, TOOTH, [0, 0, 0], 5)),
      tube([[1.4, 1, 1.4, s * 4.2], [3.2, 0.6, 1.1, s * 6.2], [5, -0.2, 0.9, s * 6.6]], SKIN, 7), ...[-1, 0, 1].map((i) => tube([[5, -0.1, 0.45, s * 6.6], [6.8, 0.1, 0.2, s * 6.6 + i * 1.1]], PALE, 4)),
    ]),
    ...([[-7.5, 2.1, 0.6, 1.7], [-4, 4, -0.8, 2.6], [-1, 4.4, 1.1, 2.4], [-3, 3.4, 2.8, 1.8], [-0.4, 3.9, -2.4, 1.8], [-10.6, 0.8, 0, 1]] as const).map(([x, y, z, r], i) => leaves([x, y, z], r, r * 0.4, MOSS[i % 3])),
    ...sprout(-3.8, 4.8, -1, 2.6), ...sprout(-1.2, 5.2, 1.4, 2.2), ...sprout(-6.6, 2.7, 0.8, 1.9),
    tube([[-2.4, 4.2, 0.3, -0.4], [-2.8, 7, 0.2, -0.7], [-2.2, 9.4, 0.04, -0.5]], BARK, 5), tube([[-2.75, 6.6, 0.15, -0.65], [-4, 8, 0.03, -1.4]], BARK, 4), tube([[-2.6, 7.3, 0.12, -0.6], [-1.5, 8.3, 0.03, 0.2]], BARK, 4),
  ];
  const head: Part[] = [
    wide([[1.5, 3.1, 1.6], [4, 3.7, 1.7], [6.6, 4.2, 1.25]], SKIN, 2.2), wide([[6.5, 4.19, 1.27], [8.1, 4.2, 0.6]], LIT, 2.2), tube([[3.9, 5.2, 0.42], [4.6, 7.8, 0.3], [6.6, 9.4, 0.22], [9, 9.2, 0.16], [10.4, 7.8, 0.12], [10.6, 6.8, 0.1]], LIT, 6), cone([10.6, 7, 0], 0.5, 0.6, DARK, [0, 0, 0], 6),
    ...both((s) => [
      ...([[4.6, 3.3], [5.7, 2.95], [6.8, 2.4], [7.7, 1.5], [8.2, 0.5]] as const).map(([x, z], i) => cone([x, 2.75 + i * 0.14, s * z], 0.24, 1.15 - (i % 2) * 0.35, TOOTH, [Math.PI, 0, 0], 5)),
      ball(0.95, SKIN, [3.6, 5.3, s * 2], undefined, 1), ball(0.36, EYE, [4.58, 5.55, s * 2.42], [0.6, 1.2, 0.6]),
    ]),
  ];
  const [hx, hy] = HINGE;
  return { body: moved(body, 0, AFLOAT, 0), lightAt: LAMP_AT, neckAt: [hx, hy + AFLOAT, 0], neck: moved(head, -hx, -hy, 0), headGlow: moved([ball(0.75, '#c4ffd8', LAMP, undefined, 1), ...both((s) => [ball(0.6, '#d9b84e', [4.1, 5.5, s * 2.25], undefined, 1)])], -hx, -hy, 0) };
}
