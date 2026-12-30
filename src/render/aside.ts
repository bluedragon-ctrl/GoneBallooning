import type { Object3D } from 'three';
import { aside } from '../sim/sight';
import type { Frame } from './frame';

/** Puts a bird on a circle around (cx, cz), at angle a and leaning into the turn. height gives its height above a place. */
export function circle(bird: Object3D, cx: number, cz: number, r: number, a: number, lean: number, height: (x: number, z: number) => number, f: Frame): void {
  const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height(x, z), [px, pz] = aside(x, y, z, f);
  bird.position.set(px - f.origin.x, y, pz - f.origin.z);
  bird.rotation.set(lean, -a - Math.PI / 2, 0);
}
