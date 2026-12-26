import * as THREE from 'three';
import { moved, part, type Ring } from '../geometry';
import { ball, both, EYE, tube, wing, type Shape } from './parts';

/** Where its neck turns, under the water. */
const HINGE = [5, -1, 0] as const;

/** How high the water stands above its lowest point. */
export const DEPTH = 4.515;

/** The one of the lake: a long neck, a back with three humps, four flippers. About 28 m long, its head 8.5 m above the water. */
export function longNeck(): Shape {
  const coat = '#4b625c', dark = '#394c49', belly = '#a9b294', moss = '#6f8250';
  const line: Ring[] = [[4, -1.2, 2.1], [5.2, -0.6, 1.95], [7, 0.6, 1.5], [8.6, 2.6, 1.05], [9.3, 5, 0.8], [9.4, 7, 0.68], [10, 8.3, 0.66], [10.9, 8.7, 0.6]];
  const hump = (x: number, at: number, wide: number, high: number) => high * Math.exp(-(((x - at) / wide) ** 2));
  const body = [
    tube([[-15.5, -1.2, 0.08], [-12.5, -1.0, 0.42], [-9, -0.8, 1.1], [-5.5, -1.3, 1.9], [-1, -1.5, 2.7], [3, -1.3, 2.6], [6.2, -1, 1.5]], coat, 10, 1.12),
    tube(Array.from({ length: 25 }, (_, i): Ring => { const x = -13.5 + i * 0.75; return [x, -0.9, 0.35 + hump(x, 0.4, 3.4, 3.3) + hump(x, -5.9, 1.9, 2.35) + hump(x, -10.3, 1.5, 1.35)]; }), coat, 9, 0.85),
    ...([[0.1, 2.5, 0.6], [1.3, 2.4, -0.5], [0.7, 2.55, 0.1], [-1, 2.25, -0.3], [-5.6, 1.52, 0.2], [-6.3, 1.45, -0.3], [-5.2, 1.35, -0.4]] as const).map((p, i) => ball(0.42 + (i % 3) * 0.1, i % 3 ? moss : dark, p, [1.5, 0.3, 1.1])),
    ...both((s) => [wing(s, [[2, 4.2, 1.6, -1.6], [5, 3.6, 1.6, -2.3], [7.2, 1.6, 0.6, -2.9]], dark), wing(s, [[1.6, -4.5, -6.6, -1.4], [4, -5.6, -7.2, -2], [5.6, -7.4, -8.2, -2.5]], dark)]),
  ];
  const neck = [
    tube(line, coat, 9), tube(line.map(([x, y, r]): Ring => [x + r * 0.34, y - r * 0.12, r * 0.78]), belly, 8, 0.8),
    tube([[10.6, 8.75, 0.72], [11.6, 8.7, 0.7], [12.6, 8.4, 0.5], [13.2, 8.25, 0.36]], coat, 8, 0.92), tube([[11, 8.35, 0.5], [13.1, 8.05, 0.28]], belly, 6),
    ...([[7.2, 2.25], [8.15, 4.1], [8.55, 6], [9, 7.7]] as const).map(([x, y]) => part(new THREE.ConeGeometry(0.28, 0.75, 4), dark, { scale: [1, 1, 0.5], rot: [0, 0, 0.9], at: [x, y, 0] })),
    ...both((s) => [ball(0.1, dark, [13.42, 8.42, s * 0.17]), ball(0.24, '#f0d27a', [11.55, 9.05, s * 0.52], undefined, 1), ball(0.14, EYE, [11.68, 9.08, s * 0.66]), tube([[10.9, 9.2, 0.13, s * 0.35], [10.5, 9.9, 0.1, s * 0.5], [10.6, 10.1, 0.13, s * 0.52]], dark, 5)]),
  ];
  return { body: moved(body, 0, DEPTH, 0), neckAt: [HINGE[0], HINGE[1] + DEPTH, 0], neck: moved(neck, -HINGE[0], -HINGE[1], 0) };
}
