import { box, cos, DEEP, ring, round, sin, thin, type Block } from '../src/data/blocks';
import type { Fire, Ribbon, Smoke } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { BEAM, DARKWOOD, OLD, PLANK, STONE, WOOD } from '../src/data/timber';

/* Drafts of a border watchtower with a beacon fire, to replace the lookout tower of the Pine forest. */

export interface Tower { blocks: Block[]; fires: Fire[]; smoke: Smoke[]; ribbons: Ribbon[] }

const DARK = '#6f645f', SLIT = '#2f2a28', IRON = '#3d3a3b', RED = '#a8392c';
const { PI } = Math;

/** A thin panel on a wall at distance `at` from the middle, on the side that looks along the angle q quarters from +z. */
const on = (q: number, at: number, along: number, y: number, tall: number, half: number, color: string, deep = 0.12, more: Partial<Block> = {}) => {
  const a = q * PI / 2, x = sin(a) * at + cos(a) * along, z = cos(a) * at - sin(a) * along;
  return q % 2 ? box(x, z, y, y + tall, deep, half, color, { thin: true, ...more }) : box(x, z, y, y + tall, half, deep, color, { thin: true, ...more });
};
/** Iron basket on a foot, with logs, fire and smoke. */
function beacon(t: Tower, y: number) {
  t.blocks.push(round(0, 0, y, y + 1.1, 0.5, 0.35, 6, IRON), round(0, 0, y + 1.1, y + 2.1, 0.9, 1.7, 8, IRON),
    ...ring(3, (a) => box(0, 0, y + 2, y + 2.4, 1.6, 0.22, DARKWOOD, { turn: a / 2, thin: true })));
  t.fires.push({ x: 0, y: y + 2.2, z: 0, kind: 'bowl' });
  t.smoke.push({ x: 0, y: y + 6, z: 0, color: '#8f8a86' });
}
/** A pole with a long red pennant. */
function banner(t: Tower, x: number, z: number, y: number) {
  t.blocks.push(box(x, z, y, y + 7, 0.14, 0.14, WOOD, thin));
  t.ribbons.push({ x, y: y + 6.9, z, long: 6, color: RED }, { x, y: y + 6.4, z, long: 4.5, color: RED });
}
/** A ring of pointed stakes with a gate in front. */
function palisade(t: Tower, r: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * PI * 2;
    if (cos(a) > 0.93) continue;
    const tall = 3.2 + (i % 3) * 0.25, wide = (PI * r) / n, at = { turn: -a };
    const x = sin(a) * r, z = cos(a) * r;
    t.blocks.push(box(x, z, DEEP, tall, wide * 1.02, 0.3, i % 2 ? WOOD : DARKWOOD, { turn: a }), box(x, z, tall, tall + 0.9, wide, 0.28, i % 2 ? WOOD : DARKWOOD, { ...at, turn: a, taper: [0.05, 0.6], thin: true }));
  }
  const g = sin(Math.acos(0.93)) * r + 0.3, z = r * 0.93;
  for (const s of [-1, 1]) t.blocks.push(box(s * g, z, DEEP, 5.2, 0.45, 0.45, BEAM));
  t.blocks.push(box(0, z, 4.6, 5.1, g + 0.6, 0.3, BEAM, thin));
}
/** A wooden stair up the front to a door high above the ground. */
function stair(t: Tower, z: number, top: number) {
  const steps = 7, run = 7;
  t.blocks.push(box(0, z + 0.9, top - 0.3, top, 1.5, 1.2, PLANK));
  for (let i = 0; i < steps; i++) t.blocks.push(box(-1.5 - (run * (i + 0.5)) / steps, z + 1.2, (top * (steps - i - 1)) / steps - 0.3, (top * (steps - i - 1)) / steps + 0.1, run / steps / 2 + 0.05, 0.85, PLANK, thin));
  t.blocks.push(box(-1.5 - run / 2, z + 2, top / 2 - 0.2, top / 2 + 0.1, 0.1, 0.1, BEAM, thin), box(1.2, z + 1.8, DEEP, top, 0.22, 0.22, BEAM), box(-1.2, z + 1.8, DEEP, top, 0.22, 0.22, BEAM));
}

/** A: a square tower of stone with a wooden fighting gallery, and the beacon on its open top. */
export function square(): Tower {
  const t: Tower = { blocks: [], fires: [], smoke: [], ribbons: [] };
  const foot = 5.2, mid = 4.6, head = 4.1, door = 6, deck = 23;
  t.blocks.push(box(0, 0, DEEP, door, foot, foot, OLD, { rough: 0.02, taper: [mid / foot, mid / foot] }), box(0, 0, door, deck, mid, mid, STONE, { taper: [head / mid, head / mid] }),
    box(0, 0, door, door + 0.45, mid + 0.25, mid + 0.25, DARK));
  for (let q = 0; q < 4; q++) for (const [y, u] of [q % 2 ? [10, 0] : [17, q ? 1.2 : -1.2]]) {
    const at = mid + ((head - mid) * (y - door)) / (deck - door);
    t.blocks.push(on(q, at - 0.05, u, y - 0.2, 2.3, 0.5, DARK), on(q, at, u, y, 1.9, 0.2, SLIT, 0.15));
  }
  t.blocks.push(on(0, mid - 0.05, 0, door + 0.45, SCALE.door + 0.35, SCALE.doorHalf + 0.3, DARK), on(0, mid, 0, door + 0.45, SCALE.door, SCALE.doorHalf, DARKWOOD, 0.18));
  stair(t, mid, door + 0.45);
  // the gallery juts out on beams
  const out = 5.7, up = deck + 3.6;
  for (let q = 0; q < 4; q++) {
    for (const u of [-2.6, 2.6]) t.blocks.push(on(q, head + 0.6, u, deck - 1.7, 1.7, 0.25, BEAM, 0.25, { taper: q % 2 ? [3.2, 1] : [1, 3.2] }));
    t.blocks.push(on(q, out - 0.15, 0, deck + 0.3, 3.3, out, PLANK, 0.15, { thin: false }), on(q, out, 0, up - 0.3, 0.3, out + 0.15, BEAM, 0.18));
    for (const u of [-5.5, 0, 5.5]) t.blocks.push(on(q, out, u, deck + 0.3, 3.3, 0.16, BEAM, 0.16));
    for (const u of [-2.75, 2.75]) t.blocks.push(on(q, out + 0.02, u, deck + 1.5, 1.3, 0.3, SLIT));
  }
  t.blocks.push(box(0, 0, deck, deck + 0.35, out, out, DARKWOOD), box(0, 0, up, up + 0.4, out + 0.3, out + 0.3, DARK));
  for (let q = 0; q < 4; q++) {
    t.blocks.push(on(q, out, 0, up + 0.4, 0.7, out + 0.3, STONE, 0.3, { thin: false }));
    for (const u of [-5.3, 0]) t.blocks.push(on(q, out, u, up + 1.1, 1, 0.7, STONE, 0.3, { thin: false }));
  }
  beacon(t, up + 0.4);
  banner(t, -4.6, -4.6, up + 0.4);
  return t;
}

/** B: a round tower with a stone crown, inside a palisade with a gate. */
export function walled(): Tower {
  const t: Tower = { blocks: [], fires: [], smoke: [], ribbons: [] };
  const n = 8, door = 5.5, deck = 25;
  const radius = (y: number) => 4.9 - (y / deck) * 1.1;
  t.blocks.push(round(0, 0, DEEP, 3, 5.8, radius(3), n, OLD, { rough: 0.02 }), round(0, 0, 3, deck, radius(3), radius(deck), n, STONE),
    round(0, 0, door, door + 0.45, radius(door) + 0.25, radius(door) + 0.25, n, DARK), round(0, 0, 15.5, 15.9, radius(15.5) + 0.2, radius(15.9) + 0.2, n, DARK, thin));
  // corbels, and a crown wider than the shaft
  t.blocks.push(round(0, 0, deck - 1.6, deck, radius(deck) - 0.1, 5.3, n, DARK), round(0, 0, deck, deck + 1.3, 5.4, 5.4, n, STONE));
  ring(n, (a) => t.blocks.push(box(sin(a) * 4.95, cos(a) * 4.95, deck + 1.3, deck + 2.7, 0.9, 0.4, STONE, { turn: a })));
  // slits on the flat sides
  for (const [i, y] of [[1, 10], [6, 12], [3, 17], [5, 20], [7, 19]] as const) {
    const a = ((i + 0.5) / n) * PI * 2, at = radius(y + 1) * cos(PI / n);
    t.blocks.push(box(sin(a) * (at - 0.04), cos(a) * (at - 0.04), y - 0.2, y + 2.1, 0.5, 0.12, DARK, { turn: a, thin: true }), box(sin(a) * at, cos(a) * at, y, y + 1.9, 0.2, 0.15, SLIT, { turn: a, thin: true }));
  }
  const z = radius(door) - 0.15;
  t.blocks.push(box(0, z, door + 0.45, door + SCALE.door + 0.75, SCALE.doorHalf + 0.3, 0.25, DARK, thin), box(0, z + 0.12, door + 0.45, door + 0.45 + SCALE.door, SCALE.doorHalf, 0.2, DARKWOOD, thin));
  stair(t, z, door + 0.45);
  // a red cloth over the door's side of the crown
  t.blocks.push(box(0, 5.4 * cos(PI / n) + 0.05, deck - 5, deck + 0.4, 1, 0.08, RED, thin));
  beacon(t, deck + 0.1);
  banner(t, -3.4, -3.4, deck + 1.3);
  palisade(t, 10.5, 20);
  return t;
}

const PALE = '#dcbc8c', HONEY = '#c49d6a', TIE = '#ad895c';

/** C: an open tower of pale timber, a guard's cabin high up, and the beacon on the deck above it. */
export function timber(): Tower {
  const t: Tower = { blocks: [], fires: [], smoke: [], ribbons: [] };
  const deck = 20, top = deck + 4.6, low = 6, high = 3.8;
  const at = (y: number) => low - ((low - high) * y) / deck;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    t.blocks.push(box(x * low, z * low, DEEP, 0.7, 0.9, 0.9, STONE, { rough: 0.04 }),
      box(x * low, z * low, 0.6, deck, 0.34, 0.34, HONEY, { lean: [-x * (low - high), -z * (low - high)] }));
  }
  // braces cross on every side, in two storeys
  for (let q = 0; q < 4; q++) {
    const c = cos(q * PI / 2), n = sin(q * PI / 2), spot = (out: number, along: number) => [n * out + c * along, c * out - n * along] as const;
    for (const [from, to] of [[0.8, 10], [10, deck - 0.3]]) for (const s of [-1, 1]) {
      const [x, z] = spot(at(from), -s * at(from)), [u, v] = spot(at(to), s * at(to));
      t.blocks.push(box(x, z, from, to, 0.14, 0.14, TIE, { thin: true, lean: [u - x, v - z] }));
    }
    t.blocks.push(on(q, at(10), 0, 9.85, 0.4, at(10) + 0.3, PALE, 0.2));
  }
  // the guard's floor, its railing, and the cabin with a door and windows
  const out = 5.2, cabin = 3.1;
  t.blocks.push(box(0, 0, deck, deck + 0.35, out, out, PALE), box(0, 0, deck + 0.35, top, cabin, cabin, PALE));
  for (let q = 0; q < 4; q++) {
    t.blocks.push(on(q, out - 0.12, 0, deck + 1.35, 0.2, out, TIE, 0.14), on(q, cabin, -cabin, deck + 0.35, top - deck - 0.35, 0.18, TIE, 0.18));
    if (q) t.blocks.push(on(q, cabin, 0, deck + 1.5, 1.7, 0.5, SLIT));
    // round shields hung on the railing
    for (const u of [-2.6, 2.6]) t.blocks.push(on(q, out + 0.06, u, deck + 0.45, 1.2, 0.65, RED, 0.08, { taper: [0.75, 0.75] }));
  }
  t.blocks.push(on(0, cabin, 0, deck + 0.35, SCALE.door, SCALE.doorHalf, DARKWOOD, 0.18));
  // the beacon deck on top, with pointed planks around it
  const rim = 4.3;
  t.blocks.push(box(0, 0, top, top + 0.4, rim, rim, HONEY));
  for (let q = 0; q < 4; q++) {
    t.blocks.push(on(q, rim - 0.15, 0, top + 0.4, 0.8, rim, PALE, 0.15, { thin: false }));
    for (const u of [-2.4, 2.4]) t.blocks.push(on(q, rim - 0.15, u, top + 1.2, 0.9, 1, PALE, 0.15, { thin: false, taper: q % 2 ? [1, 0.1] : [0.1, 1] }));
  }
  // a ladder up the front
  const z = (y: number) => at(y) + 0.3, rise = deck - 0.2;
  for (const x of [-0.8, 0.8]) t.blocks.push(box(x, z(0) + 0.9, 0, rise, 0.12, 0.12, TIE, { thin: true, lean: [0, z(rise) - z(0) - 0.9] }));
  for (let i = 1; i < 10; i++) { const y = (rise * i) / 10; t.blocks.push(box(0, z(0) + 0.9 + ((z(rise) - z(0) - 0.9) * i) / 10, y, y + 0.14, 0.8, 0.1, PALE, thin)); }
  beacon(t, top + 0.4);
  banner(t, -3.8, -3.8, top + 0.4);
  return t;
}
