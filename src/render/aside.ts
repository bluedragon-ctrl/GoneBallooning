import { smooth } from '../sim/math';
import type { Frame } from './frame';

/** Birds keep this far from the middle of the balloon, metres. */
const SHY = 13;

/** Where a bird flies that wants to be at (x, y, z): around the balloon, not through it. */
export function aside(x: number, y: number, z: number, f: Frame): [number, number] {
  const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz) || 1, room = SHY * (1 - smooth(14, 22, Math.abs(y - f.y - 7)));
  return d >= room ? [x, z] : [f.x + (dx / d) * room, f.z + (dz / d) * room];
}
