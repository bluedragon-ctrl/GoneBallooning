import type { Part } from './geometry';

/** Points tested on each facet: a grid with this many steps to a side. */
const STEPS = 8;
const SPOTS = Array.from({ length: STEPS + 1 }, (_, a) => Array.from({ length: STEPS + 1 - a }, (_, b) => [a / STEPS, b / STEPS, (STEPS - a - b) / STEPS] as const)).flat();
/** The test ray leans a little, so that it does not run along edges that stand upright. */
const LEAN_X = 0.0137, LEAN_Z = 0.0091;

interface Solid {
  pos: Float32Array;
  low: number[];
  high: number[];
}

/** Closed all around: each edge is used once from either side. An open tube hides nothing. */
function closed(p: Float32Array): boolean {
  const edges = new Map<string, number>(), corner = (i: number) => `${Math.round(p[i] * 1e3)},${Math.round(p[i + 1] * 1e3)},${Math.round(p[i + 2] * 1e3)}`;
  for (let i = 0; i < p.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
    const s = corner(i + a), t = corner(i + b), way = s < t ? 1 : -1, key = way > 0 ? s + '|' + t : t + '|' + s;
    if (s !== t) edges.set(key, (edges.get(key) ?? 0) + way);
  }
  return [...edges.values()].every((n) => n === 0);
}

function solid({ pos }: Part): Solid {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  pos.forEach((v, i) => {
    low[i % 3] = Math.min(low[i % 3], v);
    high[i % 3] = Math.max(high[i % 3], v);
  });
  return { pos, low, high };
}

/** Follows a ray upwards and counts how often it leaves the solid more than it enters. */
function holds({ pos: p, low, high }: Solid, x: number, y: number, z: number): boolean {
  if (x <= low[0] || x >= high[0] || y <= low[1] || y >= high[1] || z <= low[2] || z >= high[2]) return false;
  let turns = 0;
  for (let i = 0; i < p.length; i += 9) {
    const ay = p[i + 1] - y, by = p[i + 4] - y, cy = p[i + 7] - y;
    if (ay < 0 && by < 0 && cy < 0) continue;
    const ax = p[i] - x - LEAN_X * ay, az = p[i + 2] - z - LEAN_Z * ay, bx = p[i + 3] - x - LEAN_X * by, bz = p[i + 5] - z - LEAN_Z * by, cx = p[i + 6] - x - LEAN_X * cy, cz = p[i + 8] - z - LEAN_Z * cy;
    const u = ax * bz - az * bx, v = bx * cz - bz * cx, w = cx * az - cz * ax;
    if (!((u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0))) continue;
    if ((v * ay + w * by + u * cy) / (u + v + w) > 0) turns += Math.sign(u);
  }
  return turns !== 0;
}

/** For every facet of a model, part after part: does it lie completely inside other parts, where nobody can ever see it? */
export function unseen(parts: readonly Part[]): boolean[] {
  const solids = parts.map(solid), hides = parts.map((q) => closed(q.pos)), out: boolean[] = [];
  parts.forEach(({ pos: p }, own) => {
    const others = solids.filter((o, i) => i !== own && hides[i] && [0, 1, 2].every((k) => o.low[k] < solids[own].high[k] && o.high[k] > solids[own].low[k]));
    let last = others[0]; // the next point is most likely inside the same one
    for (let i = 0; i < p.length; i += 9) out.push(others.length > 0 && SPOTS.every(([a, b, c]) => {
      const x = p[i] * a + p[i + 3] * b + p[i + 6] * c, y = p[i + 1] * a + p[i + 4] * b + p[i + 7] * c, z = p[i + 2] * a + p[i + 5] * b + p[i + 8] * c;
      if (holds(last, x, y, z)) return true;
      const found = others.find((o) => holds(o, x, y, z));
      if (found) last = found;
      return found !== undefined;
    }));
  });
  return out;
}
