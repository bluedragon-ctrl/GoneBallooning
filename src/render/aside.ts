import type { Object3D } from 'three';
import { smooth } from '../sim/math';
import type { Frame } from './frame';

/** Birds keep this far from the middle of the balloon, metres. */
const SHY = 13;

/** Where a bird flies that wants to be at (x, y, z): around the balloon, not through it. */
export function aside(x: number, y: number, z: number, f: Frame): [number, number] {
  const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz) || 1, room = SHY * (1 - smooth(14, 22, Math.abs(y - f.y - 7)));
  return d >= room ? [x, z] : [f.x + (dx / d) * room, f.z + (dz / d) * room];
}

/** Puts a bird on a circle around (cx, cz), at angle a and leaning into the turn. height gives its height above a place. */
export function circle(bird: Object3D, cx: number, cz: number, r: number, a: number, lean: number, height: (x: number, z: number) => number, f: Frame): void {
  const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height(x, z), [px, pz] = aside(x, y, z, f);
  bird.position.set(px - f.origin.x, y, pz - f.origin.z);
  bird.rotation.set(lean, -a - Math.PI / 2, 0);
}
