import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown, type Knot, type Log } from './blocks';
import type { Light, Ribbon } from './landmarks';
import { SCALE } from './scale';
import { mix, TAU } from '../sim/math';

/*
 * The elven village of the Wild wood: rooms on floors high in silver trees with golden leaves, joined by arched bridges.
 * Not in the look of the villages of people (decided by the user): white walls, teal roofs that sweep up to needles,
 * pointed windows. Nobody is seen there yet. Kept below 20,000 facets (decided by the user).
 */

interface Elven { blocks: Block[]; crowns: Crown[]; logs: Log[]; glow: Block[]; lights: Light[]; ribbons: Ribbon[] }

const BARK = '#c4bfb1', ROOT = '#aba595', WHITE = '#ece7d8', SHADE = '#cfc8b4', WOOD = '#c2a87e', TRIM = '#cfa94a', SILK = '#f3ecd2';
const ROOF = ['#3e7f7c', '#4a8c80', '#346f78'], LEAF = ['#d9b23c', '#e6c653', '#c99a30', '#ecd56f'], LIGHT = '#ffe2a0', STONE = '#b9b3a4';

const empty = (): Elven => ({ blocks: [], crowns: [], logs: [], glow: [], lights: [], ribbons: [] });
/** A ribbon tied to the curled tip of an eave. */
const eave = (x: number, z: number, floor: number, room: number, corner: number, long: number): Ribbon => {
  const a = ((corner + 0.5) / 8) * TAU + TAU / 16, far = (room + 1.15) * 1.02 + 0.75;
  return { x: x + cos(a) * far, y: floor + 4.4 + 0.85, z: z + sin(a) * far, long, color: SILK };
};

/** A tall pointed opening on a wall that looks towards a: trim, pane and a point above. */
function lancet(out: Elven, x: number, z: number, y: number, a: number, half: number, tall: number, door = false): void {
  const at = (more: number, low: number, high: number, w: number, color: string, point = false) =>
    box(x + cos(a) * more, z + sin(a) * more, y + low, y + high, 0.09, w, color, { turn: -a, thin: true, taper: point ? [1, 0.06] : [1, 1] });
  out.blocks.push(at(0, 0, tall, half + 0.18, TRIM), at(0, tall, tall + half * 2.1, half + 0.18, TRIM, true));
  const pane = [at(0.06, door ? 0 : 0.16, tall, half, door ? '#7a9078' : LIGHT), at(0.06, tall, tall + half * 1.7, half, door ? '#7a9078' : LIGHT, true)];
  if (door) out.blocks.push(...pane, at(0.12, 0, tall + half, 0.06, TRIM));
  else out.glow.push(...pane);
}

/** A steep roof that sweeps in from wide eaves to a needle, with tips that curl up at its corners. */
function spire(out: Elven, x: number, z: number, y: number, R: number, tall: number, color = ROOF[0]): void {
  const at = [[0, R + 1.2], [0.8, R * 0.8], [tall * 0.32, R * 0.46], [tall * 0.62, R * 0.2], [tall, 0.07]] as const;
  out.blocks.push(round(x, z, y - 0.22, y, R + 1.32, R + 1.32, 8, TRIM));
  at.slice(1).forEach(([h, r], i) => out.blocks.push(round(x, z, y + at[i][0], y + h, at[i][1], r, 8, i % 2 ? ROOF[1] : color)));
  ring(8, (_, i) => {
    const a = ((i + 0.5) / 8) * TAU + TAU / 16, c = cos(a), s = sin(a), e = (R + 1.15) * 1.02;
    out.logs.push({ sides: 3, color: TRIM, path: [[x + c * e, y, z + s * e, 0.17], [x + c * (e + 0.55), y + 0.2, z + s * (e + 0.55), 0.13], [x + c * (e + 0.75), y + 0.85, z + s * (e + 0.75), 0.04]] });
  });
  out.blocks.push(box(x, z, y + tall - 0.4, y + tall + 2.2, 0.07, 0.07, TRIM, thin), round(x, z, y + tall + 0.5, y + tall + 0.95, 0.1, 0.36, 6, TRIM, thin), round(x, z, y + tall + 0.95, y + tall + 1.5, 0.36, 0.04, 6, TRIM, thin));
}

/** A round room, or only its columns, under a spire. Its door looks towards face. */
function pavilion(out: Elven, x: number, z: number, y: number, R: number, face: number, tall: number, open = false, color = ROOF[0]): void {
  const high = 4.4;
  if (!open) out.blocks.push(round(x, z, y, y + high, R, R, 8, WHITE), round(x, z, y + 0.0, y + 0.5, R + 0.14, R + 0.14, 8, SHADE));
  else out.blocks.push(round(x, z, y + high - 0.55, y + high, R, R, 8, WHITE));
  ring(8, (_, i) => {
    const a = (i / 8) * TAU + TAU / 16, e = open ? R * 0.92 : R + 0.04;
    out.blocks.push(round(x + cos(a) * e, z + sin(a) * e, y, y + high, 0.22, 0.15, 4, open ? WHITE : SHADE, thin));
  });
  const first = Math.round((face / TAU) * 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, flat = R * cos(Math.PI / 8), px = x + cos(a) * flat, pz = z + sin(a) * flat;
    if (open) continue;
    if (i === ((first % 8) + 8) % 8) lancet(out, px, pz, y, a, SCALE.doorHalf, SCALE.door - 0.9, true);
    else if (R > 3 || i % 2 === 0) lancet(out, px, pz, y + 0.9, a, Math.min(0.5, R * 0.14), 2);
  }
  spire(out, x, z, y + high, R, tall, color);
  if (open) out.glow.push(round(x, z, y + 2.2, y + 2.9, 0.1, 0.34, 6, LIGHT, thin), round(x, z, y + 2.9, y + 3.5, 0.34, 0.05, 6, LIGHT, thin));
  out.lights.push({ x, y: y + 2, z, r: R + 5 });
}

/** A floor shaped like a cup of leaves around a trunk, with a low rail that opens towards the bridges. */
function deck(out: Elven, x: number, z: number, y: number, rim: number, trunk: number, open: readonly number[]): void {
  out.blocks.push(round(x, z, y - 0.4, y, rim, rim, 12, WOOD), round(x, z, y - 0.55, y - 0.4, rim + 0.16, rim + 0.16, 12, TRIM), round(x, z, y - 2.6, y - 0.55, trunk * 1.1, rim * 0.92, 12, SHADE));
  ring(6, (a) => out.logs.push({ sides: 5, color: BARK, path: [[x + cos(a) * trunk * 0.8, y - 6, z + sin(a) * trunk * 0.8, 0.3], [x + cos(a) * rim * 0.55, y - 3.4, z + sin(a) * rim * 0.55, 0.22], [x + cos(a) * rim * 0.94, y - 0.7, z + sin(a) * rim * 0.94, 0.1]] }));
  const N = 18, e = rim - 0.2;
  const gap = (a: number) => open.some((o) => Math.abs(Math.atan2(sin(a - o), cos(a - o))) < 1.15 / e);
  const at = (i: number) => (i / N) * TAU, rail: Knot[][] = [[]];
  for (let i = 0; i <= N; i++) {
    const a = at(i);
    if (gap(a)) { rail.push([]); continue; }
    if (i < N) out.blocks.push(box(x + cos(a) * e, z + sin(a) * e, y, y + SCALE.rail, 0.07, 0.07, WHITE, { turn: -a, thin: true }));
    rail[rail.length - 1].push([x + cos(a) * e, y + SCALE.rail, z + sin(a) * e, 0.09]);
  }
  for (const path of rail) if (path.length > 1) out.logs.push({ sides: 3, color: WHITE, path });
}

/** A slender bridge that rises in a low arch, with curved rails and a rib below. */
function bridge(out: Elven, a: readonly [number, number, number], b: readonly [number, number, number]): void {
  const [ax, ay, az] = a, [bx, by, bz] = b, long = Math.hypot(bx - ax, bz - az), way = Math.atan2(bz - az, bx - ax), ux = cos(way), uz = sin(way);
  const n = Math.max(8, Math.round(long / 1.35)), rise = Math.min(1.8, long * 0.09);
  const pt = (k: number, side: number, up: number, r: number): Knot => [ax + ux * long * k - uz * side, mix(ay, by, k) + rise * 4 * k * (1 - k) + up, az + uz * long * k + ux * side, r];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pt((i + 0.5) / n, 0, 0, 0);
    out.blocks.push(box(x, z, y - 0.24, y - 0.04, long / n / 2 + 0.06, 0.9, i % 2 ? WOOD : '#cdb58c', { turn: -way, thin: true }));
  }
  const line = (side: number, up: number, r: number, color: string, steps = 6) => out.logs.push({ sides: 3, color, path: Array.from({ length: steps + 1 }, (_, i) => pt(i / steps, side, up, r)) });
  for (const s of [-1, 1]) {
    line(s * 0.95, SCALE.rail, 0.08, WHITE); line(s * 0.92, -0.2, 0.13, TRIM);
    for (let i = 1; i < 5; i++) { const [x, y, z] = pt(i / 5, s * 0.95, 0, 0); out.blocks.push(box(x, z, y - 0.2, y + SCALE.rail, 0.05, 0.05, WHITE, thin)); }
  }
  // a rib that springs from below both floors, the other way round than the deck
  out.logs.push({ sides: 3, color: BARK, path: Array.from({ length: 7 }, (_, i) => { const k = i / 6, [x, y, z] = pt(k, 0, 0, 0); return [x, y - 2.6 + 4 * k * (1 - k) * 2.3, z, 0.2] as Knot; }) });
  const [mx, my, mz] = pt(0.5, 0.95, SCALE.rail, 0);
  out.glow.push(round(mx, mz, my, my + 0.55, 0.12, 0.28, 6, LIGHT, thin), round(mx, mz, my + 0.55, my + 1, 0.28, 0.03, 6, LIGHT, thin));
}

/** A winding stair with a smooth rail. */
function stair(out: Elven, x: number, z: number, radius: number, top: number, turns: number, from: number): void {
  const steps = Math.round(top / 0.45), rail: Knot[] = [];
  for (let i = -5; i < steps; i++) {
    const a = from + (i / steps) * turns * TAU, h = (i + 1) * (top / steps);
    out.blocks.push(box(x + cos(a) * radius, z + sin(a) * radius, h - 0.18, h, 1.1, 0.6, i % 2 ? WHITE : SHADE, { turn: -a, thin: true }));
    if (i >= 0) rail.push([x + cos(a) * (radius + 1.05), h + SCALE.rail, z + sin(a) * (radius + 1.05), 0.09]);
    if (i >= 0 && i % 3 === 0) out.blocks.push(box(x + cos(a) * (radius + 1.05), z + sin(a) * (radius + 1.05), h, h + SCALE.rail, 0.05, 0.05, WHITE, thin));
  }
  out.logs.push({ sides: 3, color: WHITE, path: rail.filter((_, i) => i % 3 === 0 || i === rail.length - 1) });
}

/** A slender silver trunk with roots that flare out. */
function trunk(out: Elven, x: number, z: number, top: number, r: number): void {
  out.blocks.push(...limb([[x, DEEP, z, r * 1.7], [x, 1.6, z, r * 1.05], [x + 0.25, top * 0.55, z - 0.15, r * 0.8], [x, top, z, r * 0.55]], 8, BARK, { rough: 0.02 }));
  ring(4, (a, i) => {
    const b = a + sin(i * 4 + x) * 0.3, at = (far: number, y: number, t: number): Knot => [x + cos(b) * r * far, y, z + sin(b) * r * far, r * t];
    out.blocks.push(...limb([at(3.4, -3, 0.24), at(2, 0.8, 0.3), at(0.8, 5.4, 0.2)], 5, ROOT, thin));
  });
}

/**
 * Boughs that rise from a trunk like the sides of a vase, and golden leaves on their ends. With `around`, they first go
 * that far out, to pass a floor and its roof.
 */
function golden(out: Elven, x: number, z: number, from: number, at: number, spread: number, n: number, k: number, turned = 0, around = 0): void {
  ring(n, (a0, i) => {
    const a = a0 + turned + sin(i * 3 + x) * 0.2, y = at + [0, 2.4, 1, 3.2][i % 4], d = spread * (0.9 + (i % 3) * 0.1), px = x + cos(a) * d, pz = z + sin(a) * d;
    const way = (far: number, h: number, r: number): Knot => [x + cos(a) * far, h, z + sin(a) * far, r];
    const knots = around ? [way(around * 0.8, from + 5.5, 0.42 * k), way(around, from + 10, 0.36 * k), way(around * 1.04, mix(from + 10, y, 0.55), 0.28 * k)] : [way(d * 0.7, mix(from, y, 0.6), 0.34 * k)];
    out.blocks.push(...limb([way(0, from + (i % 2) * 2, 0.55 * k), ...knots, way(d, y, 0.14)], 5, BARK, thin));
    out.crowns.push({ x: px, y: y + 0.7, z: pz, wide: (around ? 5.2 : 4.6) * k, tall: (around ? 3 : 2.6) * k, color: LEAF[i % 3] });
    if (!around) out.crowns.push({ x: x + cos(a + 0.5) * d * 0.72, y: y + 3.4 * k, z: z + sin(a + 0.5) * d * 0.72, wide: 3.4 * k, tall: 2.3 * k, color: LEAF[(i + 1) % 4] });
    // small hanging bunches, as of a willow; narrow enough to be drawn with few facets
    out.crowns.push({ x: px + cos(a + 1) * 3 * k, y: y - 1.4 * k, z: pz + sin(a + 1) * 3 * k, wide: Math.min(1.45, 1.3 * k), tall: 2.3 * k, color: LEAF[3] });
  });
  if (around) out.crowns.push({ x, y: at + 4, z, wide: 5 * k, tall: 3 * k, color: LEAF[1] });
}

/** A lantern on a bent white post. */
function lantern(out: Elven, x: number, z: number, a: number): void {
  const c = cos(a), s = sin(a);
  out.blocks.push(round(x, z, -3, 0.4, 0.34, 0.24, 6, STONE, thin));
  out.logs.push({ sides: 5, color: WHITE, path: [[x, 0, z, 0.13], [x + c * 0.1, 2.6, z + s * 0.1, 0.11], [x + c * 0.45, 3.5, z + s * 0.45, 0.08], [x + c * 1, 3.55, z + s * 1, 0.05]] });
  out.glow.push(round(x + c, z + s, 2.7, 3.05, 0.08, 0.27, 6, LIGHT, thin), round(x + c, z + s, 3.05, 3.5, 0.27, 0.03, 6, LIGHT, thin));
  out.lights.push({ x: x + c, y: 3, z: z + s, r: 4 });
}

/** A great pointed arch of white wood, the way in. It stands across the z axis. */
function gate(out: Elven, x: number, z: number, half: number, high: number): void {
  for (const s of [-1, 1]) {
    out.blocks.push(round(x + s * half, z, DEEP, 0.7, 0.9, 0.75, 8, STONE));
    const path = (in_: number, color: string, r: number, dz: number) => out.logs.push({
      sides: 6, color, path: [[x + s * (half - in_), 0, z + dz, r], [x + s * (half + 0.25 - in_), high * 0.45, z + dz, r * 0.85], [x + s * (half * 0.66 - in_), high * 0.75, z + dz, r * 0.7], [x + s * 0.05, high - in_ * 1.6, z + dz, r * 0.5]],
    });
    path(0, WHITE, 0.42, 0); path(0.75, TRIM, 0.13, 0.05);
    out.blocks.push(round(x + s * half, z, 0.6, high * 0.45, 0.4, 0.36, 6, WHITE, { hidden: true }));
  }
  out.blocks.push(round(x, z, high - 0.2, high + 0.7, 0.1, 0.42, 6, TRIM, thin), round(x, z, high + 0.7, high + 2.2, 0.42, 0.03, 6, TRIM, thin));
  out.glow.push(round(x, z, high - 2.4, high - 1.8, 0.08, 0.3, 6, LIGHT, thin), round(x, z, high - 1.8, high - 1.2, 0.3, 0.04, 6, LIGHT, thin));
  out.lights.push({ x, y: high - 1.8, z, r: 5 });
}

interface Flet { x: number; z: number; floor: number; r: number; room: number; spire: number; open?: boolean; roof?: string }
const FLETS: readonly Flet[] = [
  { x: 0, z: 0, floor: 17, r: 2.6, room: 5.2, spire: 10 },
  { x: 22, z: 6, floor: 13, r: 1.7, room: 3.3, spire: 8, roof: ROOF[2] },
  { x: 4, z: -23, floor: 22, r: 1.8, room: 3, spire: 9, open: true },
  { x: -21, z: -8, floor: 15, r: 1.8, room: 3.5, spire: 8.5 },
  { x: -9, z: 21, floor: 10, r: 1.6, room: 2.9, spire: 7, open: true, roof: ROOF[2] },
];
const SPANS = [[0, 1], [0, 2], [0, 3], [0, 4], [3, 4]] as const;
const RIM = 2.1;

export function elvenVillage(): Elven {
  const out = empty();
  FLETS.forEach((f, id) => {
    const toward = SPANS.filter((s) => (s as readonly number[]).includes(id)).map(([m, n]) => { const o = FLETS[m === id ? n : m]; return Math.atan2(o.z - f.z, o.x - f.x); });
    const rim = f.room + RIM;
    trunk(out, f.x, f.z, f.floor + (id ? 4 : 14), f.r);
    deck(out, f.x, f.z, f.floor, rim, f.r, toward);
    pavilion(out, f.x, f.z, f.floor, f.room, Math.PI / 2, f.spire, f.open, f.roof);
    out.ribbons.push(eave(f.x, f.z, f.floor, f.room, id, 4));
  });
  // the hall of the middle tree has an upper room above its roof, at the tip of the highest trunk
  const up = 31;
  out.blocks.push(round(0, 0, up - 3.2, up, 0.9, 3.9, 10, SHADE), round(0, 0, up - 0.15, up, 4.6, 4.6, 12, TRIM));
  pavilion(out, 0, 0, up, 2.7, Math.PI / 2, 11);
  out.ribbons.push({ x: 0, y: up + 4.4 + 11 + 2.2, z: 0, long: 7, color: SILK });
  for (const [m, n] of SPANS) {
    const A = FLETS[m], B = FLETS[n], a = Math.atan2(B.z - A.z, B.x - A.x), ra = A.room + RIM - 0.3, rb = B.room + RIM - 0.3;
    bridge(out, [A.x + cos(a) * ra, A.floor, A.z + sin(a) * ra], [B.x - cos(a) * rb, B.floor, B.z - sin(a) * rb]);
  }
  stair(out, 0, 0, 4.5, FLETS[0].floor - 0.4, 1.25, 0.9);
  // the crowns leave the middle open, so that the high spire stands free of them
  golden(out, 0, 0, 24, 34.5, 14, 6, 1.3, 0.25);
  FLETS.slice(1).forEach((f, i) => golden(out, f.x, f.z, f.floor - 7, f.floor + f.spire + 7, f.room + 4.6, 3, 0.95, i * 0.9 + 0.7, f.room + RIM + 0.3));
  gate(out, 3, 29, 4.4, 9.5);
  for (const [x, z, a] of [[-4, 26, 0], [10, 26, Math.PI], [-4, 33, 0], [10, 33, Math.PI], [7, 15, Math.PI], [-24, 8, 0], [17, -12, 2.4]] as const) lantern(out, x, z, a);
  return out;
}
