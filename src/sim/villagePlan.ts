import { PLASTER, SHINGLES, STRAW, TILES, type Building, type Look } from '../data/timber';
import { BUILDINGS, STALLS, VILLAGE, type BuildingId, type Crop, type VillageKind } from '../data/villages';
import { PEN_SIZE, type Pen } from '../data/villagers';
import { TAU } from './math';
import type { Rng } from './random';

/*
 * Lays out one village: paths first, then houses along them, then fields, orchards and small things wherever room is left.
 * All places are metres from the middle of the village. The land is never changed: each building stands at its own height.
 */

export type Spot = readonly [x: number, z: number];
/** A rectangle on the ground. */
export interface Plot { x: number; z: number; turn: number; half: readonly [number, number] }
export interface Built extends Plot { id: BuildingId; look: Look; model: Building; /** Height of its threshold. */ y: number }
export interface Field extends Plot { crop: Crop }
export interface Orchard extends Plot { fruit: 'apple' | 'plum' }
export interface Fold extends Plot { of: Pen }
export interface Path { points: readonly Spot[]; /** Half its width. */ wide: number }
export interface Plan {
  houses: Built[];
  small: Built[];
  fields: Field[];
  orchards: Orchard[];
  /** Fenced, for the animals. */
  pens: Fold[];
  paths: Path[];
  /** The green, the square or another free place in the middle. */
  open: Plot;
  paved: boolean;
  fences: Spot[][];
  oak: Spot | null;
}

const { cos, sin, hypot, PI } = Math;
/** From a plot's own axes to those of the village, as three.js turns them. */
export const outOf = (p: Omit<Plot, 'half'>, u: number, v: number): Spot => [p.x + u * cos(p.turn) + v * sin(p.turn), p.z - u * sin(p.turn) + v * cos(p.turn)];
const into = (p: Plot, x: number, z: number): Spot => { const c = cos(p.turn), s = sin(p.turn), dx = x - p.x, dz = z - p.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const holds = (p: Plot, x: number, z: number, room = 0): boolean => {
  const most = p.half[0] + p.half[1] + 2 * room;
  if (Math.abs(x - p.x) > most || Math.abs(z - p.z) > most) return false;
  const [u, v] = into(p, x, z);
  return Math.abs(u) < p.half[0] + room && Math.abs(v) < p.half[1] + room;
};
const corners = (p: Plot, room = 0): Spot[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => outOf(p, a * (p.half[0] + room), b * (p.half[1] + room)));
/** Whether two plots come closer than room. */
const meets = (a: Plot, b: Plot, room: number): boolean => {
  if (hypot(a.x - b.x, a.z - b.z) > hypot(...a.half) + hypot(...b.half) + 1.5 * room) return false;
  return [a, b].every((p, i) => {
    const all = corners(i ? a : b, room).map(([x, z]) => into(p, x, z));
    return [0, 1].every((k) => Math.min(...all.map((q) => q[k])) < p.half[k] && Math.max(...all.map((q) => q[k])) > -p.half[k]);
  });
};
/** Metres from the middle of a path. */
export const toPath = ({ points }: Path, x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
};

/** Where the three roads leave the green. */
const ROADS = [0.4, 2.5, 4.6];
const GREEN: Spot = [27, 21];
const HOUSES: readonly BuildingId[] = ['townHouse', 'corner', 'cottage', 'longhouse', 'cottage', 'townHouse', 'longhouse', 'cottage'];
const CROPS: readonly Crop[] = ['wheat', 'green', 'ploughed', 'wheat', 'cabbage', 'stubble', 'green'];
const SIMPLE: Look = { wall: PLASTER[0], roof: STRAW[0] };

/** Null if there is too little room here. ground gives the height at a place, metres from the middle. */
export function layOut(kind: VillageKind, r: Rng, ground: (x: number, z: number) => number): Plan | null {
  const houses: Built[] = [], small: Built[] = [], fields: Field[] = [], orchards: Orchard[] = [], paths: Path[] = [], fences: Spot[][] = [], { layout, clearing, steep } = kind;
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], count = ([least, most]: readonly [number, number]) => least + Math.floor(r() * (most - least + 1));
  const number = { houses: count(kind.houses), fields: count(kind.fields), orchards: count(kind.orchards), woodpiles: count(kind.woodpiles), haystacks: count(kind.haystacks) };
  const has = Object.fromEntries(Object.entries(kind.extras).map(([name, chance]) => [name, r() < chance])) as Partial<Record<keyof VillageKind['extras'], boolean>>;
  let open: Plot = { x: 0, z: 0, turn: 0, half: [19, 15] };

  const edge = clearing ? clearing * 0.94 : VILLAGE.reach - 2;
  const crosses = (p: Plot, l: Path, room: number) => l.points.some(([x, z]) => holds(p, x, z, l.wide + room));
  const suits = (p: Plot, room: number, most: number, way = 1.5) => {
    if (corners(p).some((q) => hypot(...q) > edge) || [houses, fields, orchards, small, [open]].some((all: readonly Plot[]) => all.some((q) => meets(p, q, room))) || paths.some((l) => crosses(p, l, way))) return false;
    const h = [...corners(p).map((q) => ground(...q)), ground(p.x, p.z)]; // last, as it costs most
    return Math.min(...h) > VILLAGE.dry && Math.max(...h) - Math.min(...h) < most;
  };
  const stand = (id: BuildingId, look: Look, x: number, z: number, turn: number): Built => {
    const model = BUILDINGS[id](look), p = { x, z, turn, half: model.half }, front = ground(...outOf(p, ...model.door)), high = Math.max(...corners(p).map((q) => ground(...q)));
    return { ...p, id, look, model, y: Math.max(front + 0.1, high - 1.3) };
  };
  const build = (id: BuildingId, look: Look, x: number, z: number, turn: number, room: number): Built | null => {
    if (!suits({ x, z, turn, half: BUILDINGS[id](look).half }, room, steep / 4 + 0.5)) return null;
    const h = stand(id, look, x, z, turn);
    houses.push(h);
    return h;
  };
  /** Ends where the ground gets wet. */
  const path = (from: Spot, to: Spot, wide: number, bend = 0) => {
    const n = Math.max(2, Math.ceil(hypot(to[0] - from[0], to[1] - from[1]) / 4)), nx = -(to[1] - from[1]), nz = to[0] - from[0], points: Spot[] = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, b = bend * sin(k * PI) + bend * 0.4 * sin(k * 7), p: Spot = [from[0] + (to[0] - from[0]) * k + nx * b, from[1] + (to[1] - from[1]) * k + nz * b];
      if (ground(...p) < VILLAGE.dry) break;
      points.push(p);
    }
    if (points.length > 1) paths.push({ wide, points });
    return points;
  };

  // wide paths first, then the places along them
  const far = clearing ? clearing * 1.02 : 135, facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const places: [x: number, z: number, turn: number][] = [];
  if (layout === 'green') {
    const around = (a: number, k = 1): Spot => [cos(a) * GREEN[0] * k, sin(a) * GREEN[1] * k];
    paths.push({ wide: 1.5, points: Array.from({ length: 33 }, (_, i) => around((i / 32) * TAU)) });
    for (const a of ROADS) path(around(a), [cos(a) * far, sin(a) * far], 1.5, 0.09);
    for (let i = 0; i < 40; i++) { const [x, z] = around((i / 40) * TAU + r() * 0.1, 1.48); places.push([x, z, facing(x, z, 0, 0)]); }
    for (const a of ROADS) for (let d = 58; d < 90; d += 7) for (const s of [-1, 1]) { const x = cos(a) * d - sin(a) * s * 13, z = sin(a) * d + cos(a) * s * 13; places.push([x, z, facing(x, z, cos(a) * d, sin(a) * d)]); }
  } else if (layout === 'road') {
    const road = path([-far, -8], [far, 10], 1.7, 0.07);
    path([2, 0], [8, far], 1.3, -0.08);
    open = { x: -6, z: 17, turn: 0.1, half: [14.5, 12] }; // the square beside the road
    for (let i = 3; i < road.length - 3; i++) for (const s of [-1, 1]) {
      const [x, z] = road[i], dx = road[i + 1][0] - x, dz = road[i + 1][1] - z, q = hypot(dx, dz), px = x - (dz / q) * s * 11, pz = z + (dx / q) * s * 11;
      if (Math.abs(x) < 74) places.push([px, pz, facing(px, pz, x, z)]);
    }
    places.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
    for (const [x, z] of [[-15, 38], [3, 38], [18, 26], [-28, 22]]) places.unshift([x, z, facing(x, z, -6, 17)]);
  } else {
    const e = 30, up = Math.atan2(ground(0, e) - ground(0, -e), ground(e, 0) - ground(-e, 0));
    const main = path([cos(up + 1.57) * far, sin(up + 1.57) * far], [cos(up - 1.57) * far, sin(up - 1.57) * far], 1.4, 0.1);
    if (main.length < 4) return null;
    path(main[Math.floor(main.length / 2)], [cos(up + PI) * far, sin(up + PI) * far], 1.4, 0.12);
    open = { x: cos(up + PI) * 24 + sin(up) * 17, z: sin(up + PI) * 24 - cos(up) * 17, turn: -up, half: [15, 14] };
    for (let i = 0; i < 300; i++) { const b = r() * TAU, d = 14 + 58 * Math.sqrt(r()), x = cos(b) * d, z = sin(b) * d; places.push([x, z, facing(x, z, x - cos(up) * 9, z - sin(up) * 9) + (r() - 0.5) * 0.7]); }
  }

  /** Takes the first place that is free; places near the middle come first. */
  const settle = (id: BuildingId, look: Look = SIMPLE, room = 2.5) => {
    const n = places.findIndex(([x, z, turn]) => build(id, look, x, z, turn, room));
    if (n >= 0) places.splice(n, 1);
    return n >= 0;
  };
  const look = (rich = false): Look => ({ wall: pick(PLASTER), roof: rich ? (r() < 0.55 ? pick(TILES) : pick(SHINGLES)) : r() < 0.75 ? pick(STRAW) : pick(SHINGLES) }); // tiles only for those who can pay
  if (has.tower && !settle('bellTower')) return null;
  if (layout === 'green') for (let i = Math.min(39, places.length - 1); i > 0; i--) { const j = Math.floor(r() * (i + 1)); [places[i], places[j]] = [places[j], places[i]]; }
  if (has.bakehouse) settle('bakehouse', look());
  if (has.smithy) settle('smithy');
  let homes = 0;
  for (let i = 0; i < number.houses; i++) { const id = HOUSES[i % HOUSES.length]; if (settle(id, look(id === 'townHouse' || id === 'corner'), layout === 'slope' ? 5 : 3)) homes++; }
  if (homes < kind.houses[0]) return null;
  if (has.barn) for (let i = 0; i < 200; i++) { const a = r() * TAU, d = 50 + r() * 45; if (build('barn', SIMPLE, cos(a) * d, sin(a) * d, r() * TAU, 4)) break; }
  for (const h of houses) { // from each door to the nearest path
    const from = outOf(h, ...h.model.door);
    let best: Spot | null = null, least = 70;
    for (const l of paths) if (l.wide > 1) for (const q of l.points) { const d = hypot(q[0] - from[0], q[1] - from[1]); if (d < least) [least, best] = [d, q]; }
    if (best && least > 2) path(from, best, 0.75, 0.05);
  }

  // the green or square
  const green = layout === 'green', inOpen = (id: BuildingId, u: number, v: number, turn: number, look = SIMPLE) => small.push(stand(id, look, ...outOf(open, u, v), open.turn + turn));
  const oak = has.oak ? outOf(open, 10.5, 5) : null;
  inOpen('well', green ? -13 : -8, green ? -6 : -4, 0.5);
  if (oak) inOpen('bench', 10.5, 5, 0);
  if (has.stalls) STALLS.forEach((wall, i) => inOpen('stall', green ? -8 + i * 6.5 : 9, green ? -12.4 : -7 + i * 6.3, green ? 0 : -PI / 2, { ...SIMPLE, wall }));

  // fields lie side by side in groups, orchards beside them
  const most = steep * 0.62 + 1;
  for (let t = 0; t < 900 && fields.length < number.fields; t++) {
    const a = r() * TAU, d = (clearing ? 40 : 62) + r() * (clearing ? clearing - 50 : 48), half: Spot = clearing ? [8 + r() * 3, 17 + r() * 7] : [11 + r() * 3, 26 + r() * 9], turn = -a + (r() < 0.5 ? 0 : PI / 2) + (r() - 0.5) * 0.3;
    let next: Plot = { x: cos(a) * d, z: sin(a) * d, turn, half };
    for (let k = 0; k < 3 && fields.length < number.fields && suits(next, 1, most, 0.8); k++) {
      fields.push({ ...next, crop: CROPS[fields.length % CROPS.length] });
      const [x, z] = outOf(next, half[0] * 2 + 1.6, 0);
      next = { ...next, x, z };
    }
  }
  if (!fields.length && kind.fields[0]) return null;
  for (let t = 0; t < 900 && orchards.length < number.orchards; t++) {
    const a = r() * TAU, d = 45 + r() * (clearing ? clearing - 60 : 55), o: Orchard = { x: cos(a) * d, z: sin(a) * d, turn: r() * TAU, half: clearing ? [15, 12] : [19, 15], fruit: orchards.length % 2 ? 'plum' : 'apple' };
    if (suits(o, 1.5, most)) orchards.push(o);
  }
  for (const o of orchards) { // a fence around each, with a gap
    const [a, b, c, d] = corners(o, 0.6), between = (p: Spot, q: Spot, k: number): Spot => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    fences.push([between(a, b, 0.58), b, c, d, a, between(a, b, 0.42)]);
  }

  // gardens, washing, wood and hay behind and beside the houses
  const beside = (id: BuildingId, n: number, among: readonly Built[], room = 0.8) => {
    const { half } = BUILDINGS[id](SIMPLE);
    for (let t = 0; t < 200 && n > 0; t++) {
      const h = pick(among), side = r() < 0.5 ? -1 : 1, back = r() < 0.6, [x, z] = back ? outOf(h, (r() - 0.5) * h.half[0], -h.half[1] - half[1] - 1.5 - r() * 4) : outOf(h, side * (h.half[0] + half[0] + 1.2), (r() - 0.5) * 3);
      if (!suits({ x, z, turn: h.turn, half }, room, 1.6, 0.4)) continue;
      small.push({ ...stand(id, SIMPLE, x, z, h.turn), y: ground(x, z) });
      n--;
    }
  };
  const lived = houses.filter((h) => HOUSES.includes(h.id));
  beside('garden', Math.round(lived.length * 0.6), lived);
  beside('washing', 3, lived);
  beside('woodpile', number.woodpiles, lived, 0.3);
  beside('haystack', number.haystacks, houses);
  // pens last, wherever there is still room
  const pens: Fold[] = [];
  for (const of of [r() < (clearing ? 0.35 : 0.75) ? 'sheep' : 'goats', r() < 0.65 ? 'cattle' : 'horses', 'pigs'] as const) for (let t = 0; t < 400; t++) {
    const a = r() * TAU, d = 32 + r() * (clearing ? clearing - 45 : 50), p: Fold = { x: cos(a) * d, z: sin(a) * d, turn: r() * TAU, half: PEN_SIZE[of], of };
    if (pens.some((q) => meets(p, q, 1.5)) || !suits(p, 1.4, most * 0.7)) continue;
    pens.push(p);
    const [k, l, m, n] = corners(p);
    fences.push([k, l, m, n, k]);
    break;
  }
  return { houses, small, fields, orchards, pens, paths, open, paved: layout === 'road', fences, oak };
}
