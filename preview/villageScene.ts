import { material } from '../src/render/stage'; // first: it sets how colours work
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PlantKind } from '../src/data/plants';
import type { Block } from '../src/data/blocks';
import { merge, part, type Part } from '../src/render/geometry';
import { blocksGeometry, lightGeometry } from '../src/render/landmarkModels';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import { person } from './sheet';
import * as V from './village';

/*
 * Draws a draft of a whole village into the running game, to judge it on real land, in real light and haze. In the console
 * of the game: `const { showVillage } = await import('/preview/villageScene.ts'); showVillage(game, 'Meadow')`.
 * Nothing of it is part of the game: it takes plants away and adds meshes, only in this page.
 */

type Point = [x: number, z: number];
interface Placed { x: number; z: number; turn: number; half: [number, number] }
interface House extends Placed { y: number; model: V.Building }
type Crop = 'wheat' | 'green' | 'ploughed' | 'cabbage' | 'stubble';
interface Field extends Placed { crop: Crop }
interface Orchard extends Placed { fruit: 'apple' | 'plum' }
interface Path { points: Point[]; wide: number }
export interface Setting { layout: 'green' | 'road' | 'slope'; houses: number; fields: number; orchards: number; tower: boolean; extras: ('barn' | 'smithy' | 'bakehouse' | 'stalls' | 'oak')[]; clearing: number; steep: number; woodpiles: number; haystacks: number }
export const SETTINGS: Record<string, Setting> = {
  'Meadow': { layout: 'green', houses: 13, fields: 6, orchards: 2, tower: true, extras: ['barn', 'bakehouse', 'stalls', 'oak'], clearing: 0, steep: 12, woodpiles: 2, haystacks: 4 },
  'Wild wood': { layout: 'road', houses: 11, fields: 3, orchards: 1, tower: true, extras: ['smithy', 'stalls'], clearing: 100, steep: 12, woodpiles: 6, haystacks: 2 },
  'Pine forest': { layout: 'slope', houses: 10, fields: 2, orchards: 0, tower: true, extras: ['barn'], clearing: 84, steep: 18, woodpiles: 7, haystacks: 1 },
};
const TONES: Record<Crop, [string, string]> = { wheat: ['#cdaa4e', '#bd9a42'], green: ['#7da345', '#6b9040'], ploughed: ['#8a6a4c', '#7a5c42'], cabbage: ['#8b7350', '#79a05a'], stubble: ['#d8c078', '#cbb168'] };
const DIRT = '#b89a6c', SQUARE = '#b7a488';

const { cos, sin, hypot, PI } = Math, TAU = 2 * PI;
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** From the village's or a building's own axes to the world's, as three.js turns them. */
const out = (p: Placed, u: number, v: number): Point => [p.x + u * cos(p.turn) + v * sin(p.turn), p.z - u * sin(p.turn) + v * cos(p.turn)];
const into = (p: Placed, x: number, z: number): Point => { const dx = x - p.x, dz = z - p.z; return [dx * cos(p.turn) - dz * sin(p.turn), dx * sin(p.turn) + dz * cos(p.turn)]; };
const corners = (p: Placed, room = 0): Point[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => out(p, a * (p.half[0] + room), b * (p.half[1] + room)));
const holds = (p: Placed, x: number, z: number, room = 0) => { const [u, v] = into(p, x, z); return Math.abs(u) < p.half[0] + room && Math.abs(v) < p.half[1] + room; };
/** Whether two rectangles touch. */
const meets = (a: Placed, b: Placed, room: number) => [a, b].every((p, i) => {
  const all = corners(i ? a : b, room).map(([x, z]) => into(p, x, z));
  return [0, 1].every((k) => Math.min(...all.map((q) => q[k])) < p.half[k] && Math.max(...all.map((q) => q[k])) > -p.half[k]);
});
const toLine = (path: Path, x: number, z: number) => {
  let best = Infinity;
  for (let i = 1; i < path.points.length; i++) {
    const [ax, az] = path.points[i - 1], [bx, bz] = path.points[i], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
};

/** Where everything stands, relative to the middle of the village. */
export function layOut(set: Setting, seed: number, ground: (x: number, z: number) => number) {
  const r = rng(seed), houses: House[] = [], fields: Field[] = [], orchards: Orchard[] = [], paths: Path[] = [], small: House[] = [], open: Placed[] = [], fences: Point[][] = [];
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const all = () => [...houses, ...fields, ...orchards, ...small, ...open];
  const uneven = (p: Placed) => { const h = [...corners(p), [p.x, p.z] as Point].map((q) => ground(...q)); return Math.max(...h) - Math.min(...h); };
  const dry = (p: Placed) => corners(p, 2).every((q) => ground(...q) > 1.8);
  const inside = (p: Placed) => !set.clearing || corners(p).every((q) => hypot(...q) < set.clearing * 0.94);
  const free = (p: Placed, room: number, most: number, way = 1.5) => dry(p) && inside(p) && uneven(p) < most && all().every((q) => !meets(p, q, room)) && paths.every((l) => {
    for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) if (toLine(l, ...out(p, u * p.half[0], v * p.half[1])) < l.wide + way) return false;
    return true;
  });
  const stand = (model: V.Building, x: number, z: number, turn: number): House => {
    const p = { x, z, turn, half: model.half }, front = ground(...out(p, ...model.door)), high = Math.max(...corners(p).map((q) => ground(...q)));
    return { ...p, y: Math.max(front + 0.1, high - 1.3), model };
  };
  const put = (model: V.Building, x: number, z: number, turn: number, room = 2.5, most = set.steep / 4 + 0.5): House | null => {
    const h = stand(model, x, z, turn);
    if (!free(h, room, most)) return null;
    houses.push(h);
    return h;
  };
  const path = (from: Point, to: Point, wide: number, bend = 0) => {
    const n = Math.max(2, Math.ceil(hypot(to[0] - from[0], to[1] - from[1]) / 4)), nx = -(to[1] - from[1]), nz = to[0] - from[0];
    paths.push({ wide, points: Array.from({ length: n + 1 }, (_, i): Point => { const k = i / n, b = bend * sin(k * PI) + bend * 0.4 * sin(k * 7); return [from[0] + (to[0] - from[0]) * k + nx * b, from[1] + (to[1] - from[1]) * k + nz * b]; }) });
  };
  /** From a door to the nearest path. */
  const join = (h: House) => {
    const from = out(h, ...h.model.door);
    let best: Point | null = null, least = 70;
    for (const l of paths) if (l.wide > 1) for (const q of l.points) { const d = hypot(q[0] - from[0], q[1] - from[1]); if (d < least) [least, best] = [d, q]; }
    if (best && least > 2) path(from, best, 0.75, 0.05);
  };

  // wide paths first, then what stands along them
  const far = set.clearing ? set.clearing * 1.02 : 135, facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const places: [x: number, z: number, turn: number][] = [];
  if (set.layout === 'green') {
    const R: Point = [27, 21], ringAt = (a: number, k = 1): Point => [cos(a) * R[0] * k, sin(a) * R[1] * k];
    paths.push({ wide: 1.5, points: Array.from({ length: 33 }, (_, i) => ringAt((i / 32) * TAU)) });
    open.push({ x: 0, z: 0, turn: 0, half: [19, 15] });
    for (const a of [0.4, 2.5, 4.6]) path(ringAt(a), [cos(a) * far, sin(a) * far], 1.5, 0.09);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU + r() * 0.1, k = 1 + 11.5 / 24, [x, z] = ringAt(a, k); places.push([x, z, facing(x, z, 0, 0)]); }
    for (const a of [0.4, 2.5, 4.6]) for (let d = 58; d < 90; d += 7) for (const s of [-1, 1]) { const x = cos(a) * d - sin(a) * s * 13, z = sin(a) * d + cos(a) * s * 13; places.push([x, z, facing(x, z, cos(a) * d, sin(a) * d)]); }
  } else if (set.layout === 'road') {
    path([-far, -8], [far, 10], 1.7, 0.07);
    path([2, 0], [8, far], 1.3, -0.08);
    open.push({ x: -6, z: 17, turn: 0.1, half: [14.5, 12] }); // the square beside the road
    const line = paths[0].points;
    for (let i = 3; i < line.length - 3; i++) for (const s of [-1, 1]) {
      const [x, z] = line[i], dx = line[i + 1][0] - x, dz = line[i + 1][1] - z, q = hypot(dx, dz), px = x - (dz / q) * s * 11, pz = z + (dx / q) * s * 11;
      if (Math.abs(x) < 74) places.push([px, pz, facing(px, pz, x, z)]);
    }
    places.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
    for (const [x, z] of [[-15, 38], [3, 38], [18, 26], [-28, 22]] as Point[]) places.unshift([x, z, facing(x, z, -6, 17)]);
  } else {
    const e = 30, a = Math.atan2(ground(0, e) - ground(0, -e), ground(e, 0) - ground(-e, 0)); // the way up
    path([cos(a + 1.57) * far, sin(a + 1.57) * far], [cos(a - 1.57) * far, sin(a - 1.57) * far], 1.4, 0.1);
    const main = paths[0].points;
    path(main[Math.floor(main.length / 2)], [cos(a + PI) * far, sin(a + PI) * far], 1.4, 0.12);
    open.push({ x: cos(a + PI) * 24 + sin(a) * 17, z: sin(a + PI) * 24 - cos(a) * 17, turn: -a, half: [15, 14] });
    for (let i = 0; i < 300; i++) { const b = r() * TAU, d = 14 + 58 * Math.sqrt(r()), x = cos(b) * d, z = sin(b) * d; places.push([x, z, facing(x, z, x - cos(a) * 9, z - sin(a) * 9) + (r() - 0.5) * 0.7]); }
  }
  const settle = (make: () => V.Building, room?: number) => { // the first place that is free; places near the middle come first
    const model = make();
    for (let i = 0; i < places.length; i++) { const [x, z, turn] = places[i], h = put(model, x, z, turn, room); if (h) { places.splice(i, 1); return h; } }
    return null;
  };
  const look = (rich = false): V.Look => ({ wall: pick(V.PLASTER), roof: rich ? (r() < 0.55 ? pick(V.TILES) : pick(V.SHINGLES)) : r() < 0.75 ? pick(V.STRAW) : pick(V.SHINGLES) }); // tiles only for those who can pay
  const middle = open[0];
  if (set.tower) settle(V.bellTower);
  if (set.layout === 'green') for (let i = places.length - 1; i > 0; i--) if (i < 40) { const j = Math.floor(r() * (i + 1)); [places[i], places[j]] = [places[j], places[i]]; }
  if (set.extras.includes('bakehouse')) settle(() => V.bakehouse(look()));
  if (set.extras.includes('smithy')) settle(V.smithy);
  const kinds = [V.townHouse, V.corner, V.cottage, V.longhouse, V.cottage, V.townHouse, V.longhouse, V.cottage];
  for (let i = 0; i < set.houses; i++) settle(() => { const kind = kinds[i % kinds.length]; return kind(look(kind === V.townHouse || kind === V.corner)); }, set.layout === 'slope' ? 5 : 3);
  if (set.extras.includes('barn')) { places.sort((a, b) => hypot(b[0], b[1]) - hypot(a[0], a[1])); for (let i = 0; i < 200; i++) { const a = r() * TAU, d = 50 + r() * 45; if (put(V.barn(), cos(a) * d, sin(a) * d, r() * TAU, 4)) break; } }
  for (const h of [...houses]) join(h);

  // the green or square
  const inOpen = (m: V.Building, u: number, v: number, turn: number) => { const [x, z] = out(middle, u, v); small.push(stand(m, x, z, middle.turn + turn)); };
  const oak: Point | null = set.extras.includes('oak') ? out(middle, 10.5, 5) : null;
  inOpen(V.well(), set.layout === 'green' ? -13 : -8, set.layout === 'green' ? -6 : -4, 0.5);
  if (oak) inOpen(V.bench(), 10.5, 5, 0);
  if (set.extras.includes('stalls')) for (const [i, c] of ['#9c4a3a', '#566f8c', '#b08a44'].entries()) inOpen(V.stall(c), set.layout === 'green' ? -8 + i * 6.5 : 9, set.layout === 'green' ? -12.4 : -7 + i * 6.3, set.layout === 'green' ? 0 : -PI / 2);

  // fields lie side by side in groups, orchards beside them
  const crops: Crop[] = ['wheat', 'green', 'ploughed', 'wheat', 'cabbage', 'stubble', 'green'], most = set.steep * 0.62 + 1;
  let want = set.fields, crop = 0;
  for (let t = 0; t < 900 && want > 0; t++) {
    const a = r() * TAU, d = (set.clearing ? 40 : 62) + r() * (set.clearing ? set.clearing - 50 : 48), half: [number, number] = set.clearing ? [8 + r() * 3, 17 + r() * 7] : [11 + r() * 3, 26 + r() * 9], turn = -a + (r() < 0.5 ? 0 : PI / 2) + (r() - 0.5) * 0.3;
    let last: Field = { x: cos(a) * d, z: sin(a) * d, turn, half, crop: crops[crop % 7] };
    for (let k = 0; k < 3 && want > 0 && free(last, 1, most, 0.8); k++) {
      fields.push(last); want--; crop++;
      const [x, z] = out(last, half[0] * 2 + 1.6, 0);
      last = { ...last, x, z, crop: crops[crop % 7] };
    }
  }
  for (let t = 0, n = set.orchards; t < 900 && n > 0; t++) {
    const a = r() * TAU, d = 45 + r() * (set.clearing ? set.clearing - 60 : 55), o: Orchard = { x: cos(a) * d, z: sin(a) * d, turn: r() * TAU, half: set.clearing ? [15, 12] : [19, 15], fruit: n % 2 ? 'apple' : 'plum' };
    if (free(o, 1.5, most)) { orchards.push(o); n--; }
  }
  // fences around orchards, with a gap
  for (const o of orchards) { const [a, b, c, d] = corners(o, 0.6), mid = (p: Point, q: Point, k: number): Point => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; fences.push([mid(a, b, 0.58), b, c, d, a, mid(a, b, 0.42)]); }
  // gardens, washing, wood and hay behind and beside the houses
  const beside = (make: () => V.Building, n: number, among: readonly House[], room = 0.8) => { for (let t = 0; t < 200 && n > 0; t++) {
    const h = pick(among), m = make(), side = r() < 0.5 ? -1 : 1, back = r() < 0.6, [x, z] = back ? out(h, (r() - 0.5) * h.half[0], -h.half[1] - m.half[1] - 1.5 - r() * 4) : out(h, side * (h.half[0] + m.half[0] + 1.2), (r() - 0.5) * 3), p = stand(m, x, z, h.turn);
    if (free(p, room, 1.6, 0.4)) { small.push({ ...p, y: ground(x, z) }); n--; }
  } };
  const homes = houses.filter((h) => h.model.smoke.length);
  beside(() => ({ blocks: [], windows: [], smoke: [], half: [4.5, 3], door: [0, 0] }), Math.round(homes.length * 0.6), homes); // a kitchen garden, drawn as rows
  beside(() => V.washing(), 3, homes); beside(V.woodpile, set.woodpiles, homes, 0.3); beside(V.haystack, set.haystacks, houses);
  return { houses, fields, orchards, paths, small, open, fences, oak, paved: set.layout === 'road' };
}
type Plan = ReturnType<typeof layOut>;

/** Flat pieces that follow the ground: fields in furrows, paths, a paved square. */
function groundParts(plan: Plan, ground: (x: number, z: number) => number): Part[] {
  const tones = new Map<string, number[]>(), quad = (c: string, a: Point, b: Point, d: Point, e: Point, up: number) => {
    const P = (p: Point) => [p[0], ground(...p) + up, p[1]], list = tones.get(c) ?? tones.set(c, []).get(c)!;
    const up3 = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]) > 0; // always facing up
    list.push(...(up3 ? [a, b, d, a, d, e] : [a, d, b, a, e, d]).flatMap(P));
  };
  const rows = (p: Placed, n: number, along: number, colors: readonly string[], up: number, wavy = 0) => {
    const [hx, hz] = p.half, at = (i: number, j: number) => out(p, -hx + (2 * hx * i) / n, (-hz + (2 * hz * j) / along) + (j === 0 || j === along ? wavy * sin(i * 2.7 + p.x) : 0));
    for (let i = 0; i < n; i++) for (let j = 0; j < along; j++) quad(colors[i % colors.length], at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), up);
  };
  for (const f of plan.fields) rows(f, Math.round(f.half[0] * 2 / 1.9), Math.round(f.half[1] * 2 / 4), TONES[f.crop], 0.16, 0.7);
  for (const s of plan.small) if (!s.model.blocks.length) rows(s, 6, 3, TONES.cabbage, 0.16);
  if (plan.paved) rows(plan.open[0], 9, 8, [SQUARE, '#ad9a80'], 0.2, 0.6);
  const ends = plan.paths.flatMap((l) => (l.wide > 1 ? [l.points[0], l.points[l.points.length - 1]] : [])).filter((p) => hypot(...p) > 70), fade = (p: Point) => Math.min(1, 0.08 + Math.min(...ends.map((e) => hypot(p[0] - e[0], p[1] - e[1]))) / 26); // they run out in the grass
  plan.paths.forEach((l, n) => {
    const q = l.points, side = (i: number, s: number): Point => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], d = hypot(b[0] - a[0], b[1] - a[1]) || 1, w = l.wide * (1 + 0.14 * sin(i * 2.1 + s)) * fade(q[i]); return [q[i][0] - ((b[1] - a[1]) / d) * w * s, q[i][1] + ((b[0] - a[0]) / d) * w * s]; };
    for (let i = 0; i < q.length - 1; i++) quad(DIRT, side(i, -1), side(i, 1), side(i + 1, 1), side(i + 1, -1), 0.23 + 0.002 * (n % 12));
  });
  return [...tones].map(([color, pos]) => ({ pos: new Float32Array(pos), color, vary: 0.09 }));
}

/** Woven fences of willow that follow the ground. */
function fenceParts(lines: Point[][], ground: (x: number, z: number) => number): Part[] {
  const parts: Part[] = [];
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], long = hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 4.4)), turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const p = [k, k + 1].map((q): Point => [a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]), [y0, y1] = p.map((q) => ground(...q)), tilt = Math.atan2(y1 - y0, long / n);
      parts.push(part(new THREE.CylinderGeometry(0.1, 0.12, 1.9, 4, 1, true), '#8a6248', { at: [p[0][0], y0 + 0.4, p[0][1]] }));
      parts.push(part(new THREE.BoxGeometry(long / n / cos(tilt), 1, 0.12).rotateZ(tilt).rotateY(turn), '#8c7050', { at: [(p[0][0] + p[1][0]) / 2, (y0 + y1) / 2 + 0.6, (p[0][1] + p[1][1]) / 2], vary: 0.2 }));
    }
  }
  return parts;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Game = any;
const shown: { group?: THREE.Group; undo?: () => void } = {};

/** A building without the facets nobody can see. */
function trimmed(blocks: Block[]): THREE.BufferGeometry {
  const g = blocksGeometry(blocks), gone = V.unseen(blocks, g.attributes.position.array), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) { const a = g.attributes[name].array; out.setAttribute(name, new THREE.BufferAttribute(new Float32Array(Array.from(a).filter((_, i) => !gone[Math.floor(i / 9)])), 3)); }
  return out;
}

/** Finds a place that suits, clears it and puts a village there. lit = 0 (day) to 1 (all windows bright). */
export function showVillage(game: Game, biome: string, { seed = 5, lit = 0, smoke = true, skip = 0, people = true } = {}) {
  const { sim, view, stage } = game, set = SETTINGS[biome], { land } = sim, reach = set.clearing || 110;
  shown.undo?.();
  let at: Point | null = null, plan: Plan | null = null, left = skip;
  const home = { ...sim.start };
  for (let ring = 1; ring < 120 && !at; ring++) for (let i = 0; i < ring * 6 && !at; i++) {
    const a = (i / (ring * 6)) * TAU, x = home.x + cos(a) * ring * 170, z = home.z + sin(a) * ring * 170;
    const round = (d: number) => Array.from({ length: 10 }, (_, k): Point => [x + cos(k * 0.628) * d, z + sin(k * 0.628) * d]), near = [[x, z] as Point, ...round(35), ...round(70)];
    if (![[x, z] as Point, ...round(reach + 30), ...round(reach * 0.5)].every((p) => land.nameAt(...p) === biome)) continue;
    const h = near.map((p) => land.ground(...p) as number);
    if (Math.min(...h) < 2.5 || Math.max(...h) - Math.min(...h) > set.steep || (set.layout === 'slope' && Math.max(...h) - Math.min(...h) < 9) || sim.landmarks.around(x, z, 300).length || sim.rivers.near(x, z, 150).some((p: { y: number }) => p.y < 70)) continue;
    const p = layOut(set, seed, (u, v) => land.ground(x + u, z + v));
    if (p.houses.length < set.houses + (set.tower ? 1 : 0) || p.fields.length < set.fields || p.orchards.length < set.orchards || left-- > 0) continue;
    at = [x, z]; plan = p;
  }
  if (!at || !plan) return null;
  const [X, Z] = at, ground = (x: number, z: number) => land.ground(X + x, Z + z) as number, p = plan, r = rng(seed + 99), group = new THREE.Group();

  // what grows there: nothing on fields, paths and houses, and no forest in the clearing, whose edge is ragged
  const S = 180, keep = sim.plants.listing, taken = (x: number, z: number, room: number) => [...p.houses, ...p.fields, ...p.orchards, ...p.small].some((q) => holds(q, x, z, room)) || p.paths.some((l) => toLine(l, x, z) < l.wide + room * 0.4);
  sim.plants.listing = function* (cx: number, cz: number, layer: 'big' | 'small') {
    const list = yield* keep.call(sim.plants, cx, cz, layer);
    return list.filter((q: { lx: number; lz: number }) => {
      const x = cx * S + q.lx - X, z = cz * S + q.lz - Z, d = hypot(x, z);
      if (d > 175) return true;
      if (layer === 'big' && set.clearing && d < set.clearing * (1.04 + 0.2 * land.noise((x + X) / 38, (z + Z) / 38))) return false;
      return !taken(x, z, layer === 'big' ? 4.5 : 0.6) && !(layer === 'big' && p.open.some((q) => holds(q, x, z, 3)));
    });
  };
  view.chunks.chunks.forEach((c: unknown) => view.chunks.drop(c)); view.chunks.chunks.clear();

  // buildings: one mesh with all that stands, one with the windows, one for the ground, one for the light
  const geo: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = [], lights: { x: number; y: number; z: number; r: number }[] = [], bright = new THREE.Color('#ffc163');
  const place = (g: THREE.BufferGeometry, h: House) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(h.turn).setPosition(h.x, h.y, h.z));
  const add = (h: House, blocks: Block[]) => { if (blocks.length) geo.push(place(trimmed(blocks), h)); };
  for (const h of [...p.houses, ...p.small]) {
    add(h, h.model.blocks);
    if (!h.model.windows.length) continue;
    h.model.windows.forEach((w, i) => {
      const on = lit > 0 && (r() < lit), g = place(blocksGeometry([on ? { ...w, color: i % 3 ? '#ffc163' : '#ffd484' } : { ...w, color: lit ? '#2c3442' : '#56647a' }]), h);
      (on ? panes : geo).push(g);
      if (on && w.y < 8) { const [x, z] = out(h, w.x * 1.12, w.z * 1.12); lights.push({ x, y: h.y + (w.y + w.top) / 2, z, r: 3.4 }); }
    });
  }
  geo.push(merge(fenceParts(p.fences, ground)));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, casts = true) => { const q = new THREE.Mesh(g, m); q.castShadow = casts; q.receiveShadow = true; group.add(q); return q; };
  const body = mesh(mergeGeometries(geo), material), floor = mesh(merge(groundParts(p, ground)), Object.assign(material.clone(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), false);
  if (panes.length) {
    mesh(mergeGeometries(panes), new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    mesh(lightGeometry(lights), new THREE.MeshBasicMaterial({ color: bright, transparent: true, opacity: 0.012, depthWrite: false, blending: THREE.AdditiveBlending }), false).receiveShadow = false;
  }

  // plants of the village
  const many = (g: THREE.BufferGeometry, spots: [number, number, number][], casts: boolean, tints?: string[]) => {
    if (!spots.length) return;
    const m = new THREE.InstancedMesh(g, material.clone(), spots.length), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, z, k], i) => { o.position.set(x, ground(x, z), z); o.rotation.y = r() * TAU; o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tints) m.setColorAt(i, c.set(tints[i % tints.length])); });
    m.castShadow = casts; m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  };
  const grid = (q: Placed, gap: number, size: [number, number], loose = 0.25) => {
    const spots: [number, number, number][] = [];
    for (let u = -q.half[0] + gap / 2; u < q.half[0]; u += gap) for (let v = -q.half[1] + gap / 2; v < q.half[1]; v += gap) spots.push([...out(q, u + (r() - 0.5) * gap * loose, v + (r() - 0.5) * gap * loose), size[0] + r() * (size[1] - size[0])]);
    return spots;
  };
  const of = (c: Crop) => p.fields.filter((f) => f.crop === c), wheat = merge(V.wheat()), cabbage = merge(V.cabbage()), tuft = (k: PlantKind) => PLANT_GEOMETRY[k].near;
  many(wheat, of('wheat').flatMap((f) => grid(f, 1.35, [0.9, 1.25], 0.6)), false);
  many(tuft('tuft'), of('green').flatMap((f) => grid(f, 1.3, [0.9, 1.3], 0.4)), false, ['#8fb84a', '#7fa842', '#9cc255']);
  many(cabbage, [...of('cabbage').flatMap((f) => grid(f, 1.9, [0.9, 1.3], 0.15)), ...p.small.filter((s) => !s.model.blocks.length).flatMap((s) => grid(s, 1.5, [0.7, 1.1], 0.2))], false);
  const sheaves = of('stubble').flatMap((f) => grid(f, 6.5, [1, 1.3], 0.3));
  many(blocksGeometry(V.sheaf().blocks), sheaves, true);
  for (const fruit of ['apple', 'plum'] as const) many(merge(fruit === 'apple' ? V.fruitTree(...V.APPLE) : V.fruitTree(...V.PLUM)), p.orchards.filter((o) => o.fruit === fruit).flatMap((o) => grid(o, 7.4, [0.8, 1.1], 0.2)), true);
  if (p.oak) many(tuft('oak'), [[p.oak[0], p.oak[1], 0.8]], true);

  // a still picture of the smoke
  if (smoke) {
    const w = { x: 0, y: 0, z: 0 }, chimneys = p.houses.filter((h) => h.model.smoke.length && r() < 0.4), puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), new THREE.MeshLambertMaterial({ color: '#dedbd6', transparent: true, opacity: 0.2, flatShading: true, depthWrite: false }), chimneys.length * 60), o = new THREE.Object3D();
    chimneys.forEach((h, n) => {
      const [cx, top, cz] = h.model.smoke[0], [x, z] = out(h, cx, cz);
      let px = x, y = h.y + top, pz = z;
      for (let i = 0; i < 60; i++) {
        sim.windAt(X + px, Z + pz, y, w);
        const k = i / 60, size = 0.45 + 2 * Math.sqrt(k), t = 0.3;
        o.position.set(px + (r() - 0.5) * size * 0.5, y, pz + (r() - 0.5) * size * 0.5); o.rotation.set(i, i * 2, 0); o.scale.setScalar(size * (1 - 0.55 * k * k)); o.updateMatrix(); puffs.setMatrixAt(n * 60 + i, o.matrix);
        px += w.x * t * 0.6; y += 1.7 * t; pz += w.z * t * 0.6;
      }
    });
    puffs.frustumCulled = false; group.add(puffs);
  }
  if (people) for (const h of p.houses.slice(1, 5)) { const m = person(), [x, z] = out(h, h.model.door[0] + 1.6, h.model.door[1] + 3); m.position.set(x, ground(x, z), z); m.rotation.y = r() * TAU; group.add(m); }

  stage.scene.add(group);
  const follow = () => { const { x, z } = sim.balloon, far = hypot(x - X, z - Z); floor.position.y = Math.max(0, Math.min(3, (far - 300) / 200)); // as chalk figures do, over the coarser land
    group.position.set(X - view.origin.x, 0, Z - view.origin.z); group.updateMatrixWorld(true); };
  Object.assign(shown, { group, undo: () => { stage.scene.remove(group); sim.plants.listing = keep; } });
  const count = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
  return {
    x: X, z: Z, y: ground(0, 0), follow, group, plan: p,
    facets: { buildings: count(body.geometry), ground: count(floor.geometry), wheat: count(wheat), cabbage: count(cabbage), tree: count(merge(V.fruitTree(...V.APPLE))) },
    built: { houses: p.houses.length, fields: p.fields.length, orchards: p.orchards.length, small: p.small.length },
  };
}
