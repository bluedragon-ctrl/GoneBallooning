import { CFG } from '../config';
import { PLANTS } from '../data/plants';
import { VILLAGE } from '../data/villages';
import { gapTo, standing, TALLEST, toLocal, WIDEST, type Gap } from './landmarks';
import { smooth } from './math';
import type { Simulation } from './simulation';

export interface Point { x: number; y: number; z: number }

/** Birds keep this far from the middle of the balloon, metres. */
const SHY = 13;

/** Where a bird flies that wants to be at (x, y, z): around the balloon, not through it. */
export function aside(x: number, y: number, z: number, balloon: Point): [number, number] {
  const dx = x - balloon.x, dz = z - balloon.z, d = Math.hypot(dx, dz) || 1, room = SHY * (1 - smooth(14, 22, Math.abs(y - balloon.y - 7)));
  return d >= room ? [x, z] : [balloon.x + (dx / d) * room, balloon.z + (dz / d) * room];
}

/** The parts of a simulation that can stand in the way of the eye. */
export type Seen = Pick<Simulation, 'land' | 'plants' | 'landmarks'>;

/** Nothing that grows is higher than this. Trees farther away than TREES are not looked at: there the ground behind them is as good. */
const GROWN = 36, TREES = 700;
/** Above this height the land cannot come into the way of an eye that looks up. */
const HIGH = 900;

/** Metres along a ray to the ground or water, or null if it meets none within reach. dir has length 1. */
export function toLand({ land }: Pick<Seen, 'land'>, from: Point, dir: Point, reach: number): number | null {
  const above = (t: number) => from.y + dir.y * t - land.surface(from.x + dir.x * t, from.z + dir.z * t);
  for (let t = 0, last = 0; t < reach;) {
    const gap = above(t);
    if (gap <= 0) {
      for (let i = 0; i < 7; i++) {
        const half = (last + t) / 2;
        if (above(half) > 0) last = half;
        else t = half;
      }
      return t;
    }
    if (dir.y >= 0 && from.y + dir.y * t > HIGH) return null;
    last = t;
    t += Math.max(2, t * 0.02, Math.min(60, gap * 0.6)); // small steps close to the ground, where a ridge could be missed
  }
  return null;
}

/** Metres along a ray to the first ground, water, tree, rock or landmark, or null if it meets none within reach. It goes through the landmark named in `but`. */
export function toFirst(seen: Seen, from: Point, dir: Point, reach: number, but?: string): number | null {
  const ground = toLand(seen, from, dir, reach);
  let first = ground ?? reach;
  first = Math.min(first, toLandmark(seen, from, dir, first, but));
  first = Math.min(first, toPlant(seen, from, dir, first));
  return ground === null && first === reach ? null : first;
}

function toLandmark({ landmarks }: Seen, from: Point, dir: Point, reach: number, but?: string): number {
  const gap: Gap = { distance: 0, nx: 0, nz: 0 }, flat = Math.hypot(dir.x, dir.z);
  /** Whether the ray passes something of this width. */
  const beside = (l: { x: number; z: number }, wide: number) => { const at = flat > 0.01 ? Math.max(0, ((l.x - from.x) * dir.x + (l.z - from.z) * dir.z) / flat ** 2) : 0; return Math.hypot(from.x + dir.x * at - l.x, from.z + dir.z * at - l.z) > wide; };
  let first = Infinity;
  const houses = landmarks.villages?.around(from.x, from.z, reach * flat + VILLAGE.reach).flatMap((v) => (v.id === but || beside(v, VILLAGE.reach) ? [] : v.solids)) ?? [];
  for (const l of [...landmarks.around(from.x, from.z, reach * flat + WIDEST).filter((l) => l.id !== but && !beside(l, WIDEST)).map(standing), ...houses]) {
    const middle = flat > 0.01 ? ((l.x - from.x) * dir.x + (l.z - from.z) * dir.z) / flat ** 2 : 0, half = flat > 0.01 ? l.wide / flat : reach;
    if (Math.hypot(from.x + dir.x * middle - l.x, from.z + dir.z * middle - l.z) > l.wide) continue;
    for (let t = Math.max(0, middle - half); t < Math.min(reach, middle + half, first); t++) {
      const y = from.y + dir.y * t - l.y;
      if (y > TALLEST || y < -20) continue;
      const [x, z] = toLocal(l, from.x + dir.x * t, from.z + dir.z * t);
      if (l.blocks.some((b) => !b.thin && y > b.y && y < b.top && gapTo(b, x, z, y, l.stretch, gap).distance < 0.3)) first = t;
    }
  }
  return first;
}

function toPlant({ land, plants }: Seen, from: Point, dir: Point, reach: number): number {
  const S = CFG.world.chunk, done = new Set<string>(), flat = dir.x ** 2 + dir.z ** 2;
  let first = Infinity;
  for (let t = 0; t < Math.min(reach, TREES, first); t += 20) {
    const x = from.x + dir.x * t, z = from.z + dir.z * t, cx = Math.floor(x / S), cz = Math.floor(z / S), key = cx + ',' + cz;
    if (done.has(key) || from.y + dir.y * t > land.surface(x, z) + GROWN) continue;
    done.add(key);
    for (const s of plants.solidsOf(cx, cz)) {
      const { shape } = PLANTS[s.kind];
      if (!shape) continue;
      const at = Math.max(0, flat > 1e-4 ? ((s.x - from.x) * dir.x + (s.z - from.z) * dir.z) / flat : 0), y = from.y + dir.y * at - s.y;
      if (at >= first || at > reach || y < 0 || y > shape.top * s.size) continue;
      if (Math.hypot(from.x + dir.x * at - s.x, from.z + dir.z * at - s.z) < shape.wide * s.size * 0.8) first = at;
    }
  }
  return first;
}
