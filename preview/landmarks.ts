import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Knot, type Log } from '../src/data/blocks';
import * as V from './village';

/*
 * Drafts of landmarks that are to look medieval, beside the villages. Each keeps the room, the road, the sails and the
 * wheel of the one in the game, so that nothing moves in worlds that exist.
 */

export interface Draft { blocks: Block[]; logs?: Log[]; /** Turns into the wind as a whole, with the sails. */ turns?: Block[]; turnLogs?: Log[] }

const STONE = '#a89a8c', PALE = '#b3a596', OLD = '#8f8479', EDGE = '#978a7d', BEAM = '#5d4435', WOOD = '#7d5f48', PLANK = '#8f7053', WEATHERED = '#84705d', IVY = ['#5f7f3a', '#6c8c42', '#53712f'];
const { sqrt, min, max, SQRT1_2, PI } = Math;
/** Half the side of a square trunk, as the radius it needs. */
const square = (half: number) => half / SQRT1_2;

/* ---------- Round arches ---------- */

interface Arch { x: number; r: number }
/** How far up the arches the stone changes its slope, as angles. */
const STEPS = [0, 0.4, 0.75, 1.08, 1.36, PI / 2].map(sin);
/** The stone between two round arches that spring from one height: it widens until it meets the stone of the next. */
function between(left: Arch | null, right: Arch | null, edge: [number, number], from: number, hz: number, color: string, more: Partial<Block> = {}): Block[] {
  const big = max(left?.r ?? 0, right?.r ?? 0), at = (a: Arch, y: number, s: number) => a.x + s * sqrt(max(0, a.r * a.r - y * y));
  const side = (y: number): [number, number] => [left ? at(left, min(y, left.r), 1) : edge[0], right ? at(right, min(y, right.r), -1) : edge[1]];
  const levels = [...new Set([left?.r ?? 0, right?.r ?? 0].filter(Boolean).flatMap((r) => STEPS.map((k) => k * r)))].sort((a, b) => a - b).filter((y, i, all) => !i || y - all[i - 1] > big * 0.03 || y === big);
  return levels.slice(1).map((y1, i) => {
    const y0 = levels[i], [a0, b0] = side(y0), [a1, b1] = side(y1), w0 = (b0 - a0) / 2, w1 = (b1 - a1) / 2;
    return box((a0 + b0) / 2, 0, from + y0, from + y1, w0, hz, color, { taper: [w1 / w0, 1], lean: [(a1 + b1 - a0 - b0) / 2, 0], ...more });
  });
}
/** Its row of wedge stones, on both faces. */
const ringOf = (a: Arch, from: number, hz: number, half: number, n = 7, color = EDGE): Log[] => [-1, 1].map((s) => ({
  sides: 4, color, path: Array.from({ length: n + 1 }, (_, i): Knot => { const w = PI * (1 - i / n); return [a.x + cos(w) * (a.r + half * 0.6), from + sin(w) * (a.r + half * 0.6), s * hz, square(half)]; }),
}));

/* ---------- Stone bridge ---------- */

/** Height of the road, from one bank over the hump to the other. */
const road = (x: number) => 9.5 - 3 * (x / 40) ** 2;
/** Five round arches, the widest in the middle, and piers pointed against the current. gate = with a tower over the road. */
export function bridge(gate = false): Draft {
  const SPRING = 0.6, HZ = 3.7, arches: Arch[] = [{ x: -30, r: 5 }, { x: -16, r: 6 }, { x: 0, r: 7 }, { x: 16, r: 6 }, { x: 30, r: 5 }], blocks: Block[] = [], logs: Log[] = [];
  for (let i = 0; i <= arches.length; i++) {
    const l = arches[i - 1] ?? null, r = arches[i] ?? null, a = l ? l.x + l.r : -40, b = r ? r.x - r.r : 40, x = (a + b) / 2, tone = i % 2 ? STONE : PALE;
    blocks.push(box(x, 0, DEEP, SPRING, (b - a) / 2, HZ, OLD), ...between(l, r, [a, b], SPRING, HZ, tone));
    const from = l ? l.x : -40, to = r ? r.x : 40, foot = SPRING + max(l?.r ?? 0, r?.r ?? 0), n = Math.round((to - from) / 2.7);
    for (let k = 0; k < n; k++) { const u = from + ((to - from) * k) / n, v = from + ((to - from) * (k + 1)) / n, top = min(road(u), road(v)); if (top > foot) blocks.push(box((u + v) / 2, 0, foot, top, (v - u) / 2, HZ, tone)); }
    if (l && r) for (const s of [-1, 1]) blocks.push(box(x, s * 3.7, DEEP, 3.7, 1.35, 1.35, OLD, { turn: PI / 4 }), box(x, s * 3.7, 3.7, 6, 1.45, 1.45, EDGE, { turn: PI / 4, taper: [0.1, 0.1] }));
  }
  for (const a of arches) logs.push(...ringOf(a, SPRING, HZ, 0.34));
  const line = (z: number, up: number, half: number, color: string): Log => ({ sides: 4, color, path: Array.from({ length: 11 }, (_, i): Knot => { const x = -40 + i * 8; return [x, road(x) + up, z, square(half)]; }) });
  for (const z of [-2.4, -0.8, 0.8, 2.4]) logs.push(line(z, -0.68, 0.82, z * z > 1 ? '#a8977f' : '#b3a28a')); // the road
  for (const s of [-1, 1]) logs.push(line(s * 3.55, 0.05, 0.36, EDGE), line(s * 3.5, 0.72, 0.36, STONE)); // ledge and parapet
  if (gate) {
    const x = -23.5, y = road(x) - 0.4, w = 2.9;
    for (const s of [-1, 1]) blocks.push(box(x, s * 4.15, DEEP, y + 5, w, 1.35, STONE), box(x, s * 5.9, DEEP, y + 1, w * 0.8, 0.9, OLD, { taper: [1, 0.3], lean: [0, -s * 0.6] }));
    blocks.push(box(x, 0, y + 5, y + 9, w, 5.5, STONE), box(x, 0, y + 9, y + 9.3, w + 0.35, 5.85, BEAM), box(x, 0, y + 9.3, y + 12.4, w + 0.25, 5.75, V.PLASTER[1]));
    const b = V.start(1, 1, [0, 0]);
    V.frame(b, x + w + 0.25, 'right', [-5.6, -1.9, 1.9, 5.6], y + 9.3, y + 12.4); V.frame(b, x - w - 0.25, 'left', [-5.6, -1.9, 1.9, 5.6], y + 9.3, y + 12.4);
    V.roof(b, x, 0, y + 12.4, w + 0.25, 5.75, V.SHINGLES[0], V.PLASTER[1], 'z', 1.3);
    V.pane(b, x + w + 0.25, 0, y + 10.1, 'right', 0.6, 1.5); V.pane(b, x - w - 0.25, 0, y + 10.1, 'left', 0.6, 1.5);
    for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) blocks.push(box(x + s * w, z, y + 5.8, y + 7.6, 0.12, 0.24, '#3b3f48', thin));
    blocks.push(...b.blocks, ...b.windows);
  }
  return { blocks, logs };
}

/* ---------- Post mill ---------- */

/** A wooden house on one heavy post. All but its foot turns into the wind; the sails sit where those in the game do. */
export function postMill(): Draft {
  const blocks: Block[] = [
    round(0, 0, DEEP, 1.6, 7.4, 7, 10, OLD, { rough: 0.03 }), round(0, 0, 1.6, 2, 6.7, 6.5, 10, '#8f9a58'),
    round(0, 0, 1.8, 10.4, 1.15, 0.95, 8, BEAM), box(0, 0, 2, 2.9, 5.9, 0.5, WOOD), box(0, 0, 2.4, 3.3, 0.5, 5.9, WOOD),
    ...ring(4, (a) => box(cos(a) * 5.2, sin(a) * 5.2, 2.8, 8.6, 0.42, 0.42, WOOD, { lean: [-cos(a) * 4.4, -sin(a) * 4.4] })),
  ];
  const b = V.start(1, 1, [0, 0]), low = 9.6, top = 20.6, hx = 3.9, hz = 4.5;
  b.blocks.push(box(0, 0, low - 0.5, low, hx + 0.25, hz + 0.25, BEAM), box(0, 0, low, 15.2, hx, hz, PLANK), box(0, 0, 15.2, 15.6, hx + 0.3, hz + 0.3, BEAM), box(0, 0, 15.6, top, hx + 0.15, hz + 0.15, WEATHERED));
  V.roof(b, 0, 0, top, hx + 0.15, hz + 0.15, V.SHINGLES[0], PLANK, 'z', 1.75);
  for (const [y0, y1, more] of [[low, 15.2, 0], [15.6, top, 0.15]] as const) {
    for (const s of ['left', 'right'] as const) V.frame(b, (s === 'left' ? -1 : 1) * (hx + more), s, [-4.35, 0, 4.35], y0, y1);
    V.frame(b, hz + more, 'front', [-3.75, 3.75], y0, y1); V.frame(b, -hz - more, 'back', [-3.75, 3.75], y0, y1, y0 > 12);
  }
  V.pane(b, hx, -2.2, 11.8, 'right', 0.5); V.pane(b, -hx, 2.2, 11.8, 'left', 0.5); V.pane(b, 0, hz + 0.15, 17, 'front', 0.5); V.pane(b, hx + 0.15, 2.1, 17.4, 'right', 0.5); V.pane(b, -hx - 0.15, -2.1, 17.4, 'left', 0.5);
  b.blocks.push(V.panel(0, -hz, low, 3.3, 1.05, 'back', BEAM, 0.12), V.panel(0, -hz, low, 3, 0.8, 'back', '#6b4a35', 0.2), box(0, 5.2, 23.1, 24.1, 0.5, 0.6, BEAM, thin));
  // ladder and tail pole, by which the miller turns it: they stay within 10 m, or they would go through the cottage
  b.blocks.push(box(0, -5.5, low - 0.3, low, 1.5, 1.1, PLANK, thin), ...Array.from({ length: 9 }, (_, i) => box(0, -6.6 - i * 0.36, 8.4 - i * 1.02, 8.55 - i * 1.02, 0.95, 0.3, PLANK, thin)));
  const turnLogs: Log[] = [...[-1, 1].map((s): Log => ({ sides: 4, color: BEAM, path: [[s * 1, low - 0.2, -6.2, 0.22], [s * 1, 0, -9.7, 0.22]] })), { sides: 5, color: WOOD, path: [[2.2, low - 0.2, -4, 0.3], [2.2, 2.4, -9.9, 0.2]] }];
  const home = V.cottage({ wall: V.PLASTER[0], roof: V.STRAW[0] }), shift = (q: Block): Block => ({ ...q, x: q.x + 16.5, z: q.z + 2 });
  blocks.push(...[...home.blocks, ...home.windows].map(shift), ...[[-9, 7], [-10.4, 5.4]].map(([x, z]) => round(x, z, -1, 1.3, 0.75, 0.55, 7, '#cdb98f', thin)));
  return { blocks, turns: [...b.blocks, ...b.windows], turnLogs };
}

/* ---------- Aqueduct ---------- */

/** Two rows of arches from an older time. One end has fallen, and green grows where the water ran. */
export function aqueduct(): Draft {
  const blocks: Block[] = [], logs: Log[] = [], STEP = 22, SPRING = 15.6, R = 7.8, HZ = 3.7, DECK = 25.2, pier = (i: number) => -66 + i * STEP;
  const spans: (Arch | null)[] = [null, ...[0, 1, 2, 3, 4].map((i) => ({ x: pier(i) + STEP / 2, r: R })), null];
  for (let i = 0; i < 7; i++) {
    const x = pier(i), tone = i % 2 ? STONE : PALE, w = STEP / 2 - R, l = i < 6 ? spans[i] : null, r = i < 6 ? spans[i + 1] : null;
    blocks.push(box(x, 0, DEEP, 3, w + 0.8, HZ + 0.9, OLD, { rough: 0.02 }), box(x, 0, 3, SPRING - 0.7, w + 0.1, HZ + 0.15, tone, { taper: [0.98, 0.97] }), box(x, 0, SPRING - 0.7, SPRING, w + 0.45, HZ + 0.4, EDGE));
    if (i === 6) blocks.push(box(x, 0, SPRING, 20.5, w, HZ, tone, { rough: 0.06, taper: [0.8, 0.95], lean: [0.4, 0] })); // alone after the fall
    else blocks.push(...between(l, r, [x - w, x + w], SPRING, HZ, tone));
    if (i === 0) blocks.push(box(x - 5.6, 0, DEEP, 23.4, 2.6, HZ, STONE, { rough: 0.05 }));
  }
  // the first stones of the arch that fell
  blocks.push(box(47.3 + 1.2, 0, SPRING, 20.6, 1.6, HZ, STONE, { taper: [1.6, 0.96], lean: [0.8, 0], rough: 0.05 }), box(46.6, 0, 20.4, 24.6, 3.1, HZ, PALE, { taper: [0.75, 0.9], lean: [-0.8, 0], rough: 0.07 }));
  for (const a of spans) if (a) logs.push(...ringOf(a, SPRING, HZ, 0.5, 8));
  const from = -69, to = 44.5;
  blocks.push(box((from + to) / 2, 0, SPRING + R, DECK, (to - from) / 2, HZ, STONE), box((from + to) / 2 - 0.5, 0, DECK, DECK + 0.7, (to - from) / 2, HZ + 0.45, EDGE));
  // the upper row: three small arches over each large one, and the channel on top
  const low = DECK + 0.7, small = STEP / 3, r2 = 2.65, spring = low + 3.4, hz = 2.7, last = 11, row: Arch[] = Array.from({ length: last }, (_, i) => ({ x: -66 + small * (i + 0.5), r: r2 }));
  for (let i = 0; i <= last; i++) {
    const x = -66 + small * i, w = small / 2 - r2, tone = i % 2 ? PALE : STONE, end = i === last;
    blocks.push(box(x, 0, low, spring, w, hz, tone));
    blocks.push(...(end ? [box(x - 0.2, 0, spring, spring + 2.4, w * 1.25, hz, tone, { rough: 0.08, taper: [1.3, 0.9], lean: [-0.8, 0] })] : between(row[i - 1] ?? null, row[i], [x - w, x + w], spring, hz, tone)));
  }
  for (const a of row) logs.push(...ringOf(a, spring, hz, 0.24, 5));
  const top = spring + r2, a = -67.5, b = 11.5;
  blocks.push(box((a + b) / 2, 0, top, top + 1.2, (b - a) / 2, hz, STONE), ...[-1, 1].map((s) => box((a + b) / 2, s * 2.2, top + 1.2, top + 3, (b - a) / 2 - 0.6, 0.55, PALE)), box((a + b) / 2, 0, top + 1.2, top + 1.7, (b - a) / 2 - 0.8, 1.7, '#7f8f52', thin));
  blocks.push(box(12.4, 0.3, top - 0.6, top + 2, 1.5, 2.3, STONE, { rough: 0.12, taper: [0.7, 0.7] }), box(20, -1, low, low + 1.5, 1.6, 1.4, STONE, { rough: 0.12, turn: 0.5 }), box(33, 0.8, low, low + 3.3, 1.1, 2.4, PALE, { rough: 0.1, taper: [0.8, 0.7] }), box(38.5, 0.6, low, low + 1.2, 1.9, 1.7, OLD, { rough: 0.12, turn: 0.9 }));
  for (const [x, z, h, t] of [[53, 4.5, 1.6, 0.4], [58, -3, 2.6, 1.1], [55.5, 0.5, 0.9, 2], [50.5, -6, 1.1, 0.8]]) blocks.push(box(x, z, DEEP, h, 2.6, 2, OLD, { rough: 0.14, turn: t, taper: [0.8, 0.7] }));
  // ivy hangs from the ledges, and small bushes stand on them
  [[-55, 1, 6.5], [-47.5, 1, 4], [-46.4, -1, 8], [-21.5, 1, 9], [1.5, -1, 7], [22, 1, 8.5], [42.6, 1, 9.5], [43, -1, 7]].forEach(([x, s, long], i) => {
    for (let k = 0; k < 5; k++) { const u = x + (k - 2) * 0.85, l = long * [0.42, 0.8, 1, 0.62, 0.3][(k + i) % 5]; blocks.push(box(u, s * (HZ + (k % 2 ? 0.2 : 0.3)), DECK + 0.4 - l, DECK + 0.5, 0.42, 0.14, IVY[(i + k) % 3], { thin: true, taper: [1.5, 1.3], lean: [((k * 7 + i) % 3 - 1) * 0.35, 0], rough: 0.12 })); }
    blocks.push(box(x, s * (HZ + 0.35), DECK + 0.1, DECK + 1, 2.3, 0.3, IVY[i % 3], { thin: true, rough: 0.12, taper: [0.7, 0.8] }));
  });
  [[-40, 1], [16, 1.2], [27, -1], [41, 0.6]].forEach(([x, z], i) => blocks.push(round(x, z, low - 0.2, low + 1.4 + (i % 2) * 0.8, 1.1, 1.5, 6, IVY[i % 3], { thin: true, rough: 0.14 }), round(x, z, low + 1.4 + (i % 2) * 0.8, low + 2.5 + (i % 2), 1.5, 0.5, 6, IVY[(i + 1) % 3], { thin: true, rough: 0.14 })));
  return { blocks, logs };
}

/* ---------- Water mill ---------- */

/** The wheel of the one in the game turns before it. */
export function waterMill(): Draft {
  const b = V.start(1, 1, [0, 0]), wall = V.PLASTER[0], low = 4.1, top = 9.5;
  b.blocks.push(box(0, 0, DEEP, low, 6, 4.3, STONE, { rough: 0.015 }), box(0, 0, low, low + 0.35, 6.35, 4.6, BEAM), box(0, 0, low + 0.35, top, 6.2, 4.45, wall));
  V.roof(b, 0, 0, top, 6.2, 4.45, V.SHINGLES[0], wall, 'x', 1.3);
  for (const s of ['front', 'back'] as const) V.frame(b, (s === 'front' ? 1 : -1) * 4.45, s, [-6, -2, 2, 6], low + 0.3, top);
  for (const s of ['left', 'right'] as const) V.frame(b, (s === 'left' ? -1 : 1) * 6.2, s, [-4.2, 0, 4.2], low + 0.3, top);
  for (const x of [-4, 0, 4]) V.pane(b, x, 4.45, 6.2, 'front', x ? 0.5 : 0.6); for (const x of [-4, 4]) V.pane(b, x, -4.45, 6.2, 'back', 0.5); for (const z of [-2.1, 2.1]) V.pane(b, 6.2, z, 6.2, 'right', 0.5);
  V.door(b, 6, -1, 'right'); V.chimney(b, 3.4, -5, 16);
  // a hoist for the sacks under the gable
  b.blocks.push(box(7.4, 0, 12.6, 13, 0.9, 0.18, BEAM, thin), box(8, 0, 9.6, 12.6, 0.04, 0.04, '#d8c8a0', thin), round(8, 0, 8.4, 9.7, 0.5, 0.35, 7, '#cdb98f', thin));
  // lean-to
  b.blocks.push(box(-8.5, -0.8, DEEP, 0.8, 2.4, 3.3, OLD), box(-8.5, -0.8, 0.8, 3.7, 2.3, 3.1, PLANK), box(-8.4, -0.8, 3.5, 6.4, 3, 3.8, V.STRAW[1], { taper: [0.5, 0.9], lean: [1.4, 0] }));
  // the post that carries the axle, and the jetty, as in the game
  b.blocks.push(box(-1, 8.2, DEEP, 3, 0.35, 0.35, WOOD), box(9.6, 5.6, -0.6, -0.2, 3.4, 2.6, '#9a7253'), ...[7, 12.2].map((x) => box(x, 7.8, DEEP, 0.6, 0.18, 0.18, WOOD, thin)), ...limb([[10.6, -0.2, 4.4, 0.45], [10.6, 0.9, 4.4, 0.35]], 7, '#cdb98f', thin));
  return { blocks: [...b.blocks, ...b.windows] };
}
export const DRAFTS = { bridge, windmill: postMill, viaduct: aqueduct, waterMill } as const;
