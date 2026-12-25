import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown, type Extra, type Knot } from './blocks';
import type { Light, Smoke } from './landmarks';
import { SCALE } from './scale';
import { mix, smooth, TAU } from '../sim/math';

/** Large landmarks of the Wild wood that are made of many pieces. */
interface Grove { blocks: Block[]; crowns: Crown[]; glow: Block[]; lights: Light[]; smoke: Smoke[] }

const BARK = '#6a5445', ROOT = '#5f4b3e', PLANK = '#a07a55', BEAM = '#6b4a35', ROPE = '#d8c394', LAMP = '#ffd27a';

/* ---------- Treehouse village ---------- */

interface Tree { x: number; z: number; floor: number; r: number; hut: number; wall: string; roof: string; door: number; crowned: boolean; steep?: number }
const TREES: readonly Tree[] = [
  { x: 0, z: 0, floor: 15, r: 2.6, hut: 5.2, wall: '#f0e3c8', roof: '#8d4a38', door: 1, crowned: true, steep: 5.4 },
  { x: 21, z: 5, floor: 17.5, r: 2, hut: 4.2, wall: '#c99f6e', roof: '#5f7a3e', door: 2, crowned: false },
  { x: 7, z: -21, floor: 13, r: 1.9, hut: 4, wall: '#f0e3c8', roof: '#b0793f', door: 3, crowned: true },
  { x: -18, z: -12, floor: 18.5, r: 2.1, hut: 4.4, wall: '#d8b584', roof: '#8d4a38', door: 1, crowned: false },
  { x: -17, z: 13, floor: 13.5, r: 1.9, hut: 4, wall: '#f0e3c8', roof: '#5f7a3e', door: 1, crowned: true },
  { x: 9, z: 21, floor: 12.5, r: 1.8, hut: 3.9, wall: '#c99f6e', roof: '#b0793f', door: 1, crowned: false },
];
/** Which trees a bridge joins. */
const BRIDGES: readonly (readonly [number, number])[] = [[0, 1], [0, 3], [0, 4], [0, 5], [0, 2], [3, 4], [2, 1]];
const DECK = 2.3, SIDES = 12;

const planted = (x: number, z: number, r: number, roots: number): Block[] => ring(roots, (a, i) => {
  const b = a + sin(i * 5 + x) * 0.25, at = (far: number, y: number, thick: number): Knot => [x + cos(b) * r * far, y, z + sin(b) * r * far, r * thick];
  return limb([at(3.1, -3, 0.36), at(1.9, 0.9, 0.36), at(0.75, 5, 0.2)], 5, ROOT);
}).flat();

const emptyGrove = (): Grove => ({ blocks: [], crowns: [], glow: [], lights: [], smoke: [] });

function lamp({ blocks, glow }: Grove, x: number, y: number, z: number): void {
  blocks.push(round(x, z, y + 0.55, y + 0.85, 0.34, 0.05, 5, '#4a3a30', thin));
  glow.push(round(x, z, y, y + 0.55, 0.22, 0.26, 5, LAMP, thin));
}

/** The floor around a trunk on struts, with a railing that is open where bridges start. */
function platform({ blocks }: Grove, { x, z, floor: y, r, hut }: Tree, id: number): void {
  const rim = hut + DECK, e = rim - 0.15, flat = e * cos(Math.PI / SIDES), half = e * sin(Math.PI / SIDES);
  const open = BRIDGES.filter((b) => b.includes(id)).map((b) => {
    const o = TREES[b[0] === id ? b[1] : b[0]];
    return Math.round((Math.atan2(o.z - z, o.x - x) / TAU) * SIDES + SIDES) % SIDES;
  });
  blocks.push(
    round(x, z, y - 0.45, y, rim, rim, SIDES, PLANK), round(x, z, y - 0.9, y - 0.45, rim * 0.82, rim * 0.82, SIDES, BEAM),
    ...ring(6, (a) => limb([[x + cos(a) * r * 0.8, y - 5, z + sin(a) * r * 0.8, 0.3], [x + cos(a) * rim * 0.86, y - 0.5, z + sin(a) * rim * 0.86, 0.24]], 5, BEAM, thin)).flat(),
  );
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * TAU, c = a + TAU / SIDES / 2;
    blocks.push(box(x + cos(c) * e, z + sin(c) * e, y, y + SCALE.rail + 0.1, 0.09, 0.09, BEAM, thin));
    if (open.includes(i)) continue;
    for (const h of [0.5, SCALE.rail - 0.14]) blocks.push(box(x + cos(a) * flat, z + sin(a) * flat, y + h, y + h + 0.12, 0.05, half, PLANK, { turn: -a, thin: true }));
  }
}

/** Eight walls around the trunk, posts at the corners, a pointed shingle roof and a chimney. */
function hut(out: Grove, t: Tree, id: number): void {
  const { blocks, glow, lights, smoke } = out, { x, z, floor: y, hut: R } = t;
  const flat = R * cos(Math.PI / 8), eaves = y + 3.9, peak = eaves + (t.steep ?? 4.4), bend = eaves + (peak - eaves) * 0.42;
  blocks.push(
    round(x, z, y, eaves, R, R, 8, t.wall), round(x, z, eaves - 0.35, bend, R + 1.25, R * 0.72, 8, t.roof),
    round(x, z, bend, peak, R * 0.72 + 0.35, t.crowned ? t.r * 0.8 : 0.12, 8, t.roof), round(x, z, y + 1.15, y + 1.35, R + 0.06, R + 0.06, 8, BEAM, thin),
    ...ring(8, (_, i) => { const c = ((i + 0.5) / 8) * TAU; return box(x + cos(c) * R, z + sin(c) * R, y, eaves, 0.17, 0.17, BEAM, { turn: -c, thin: true }); }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, wall = (low: number, high: number, deep: number, half: number, color: string) => box(x + cos(a) * flat, z + sin(a) * flat, y + low, y + high, deep, half, color, { turn: -a, thin: true });
    if (i === t.door) {
      blocks.push(wall(0, SCALE.door + 0.2, 0.1, SCALE.doorHalf + 0.2, BEAM), wall(0, SCALE.door, 0.17, SCALE.doorHalf, '#8f5a3c'));
      lamp(out, x + cos(a + 0.36) * (R + 0.35), y + 2.1, z + sin(a + 0.36) * (R + 0.35));
    } else if ((i + t.door) % 2) {
      blocks.push(wall(1.35, 3.25, 0.1, 0.8, BEAM), wall(1.5, 3.1, 0.19, 0.06, BEAM), wall(2.25, 2.37, 0.19, 0.62, BEAM));
      glow.push(wall(1.5, 3.1, 0.16, 0.62, '#ffcf73'));
    }
  }
  const chimney = 2.2 + id, cx = x + cos(chimney) * R * 0.6, cz = z + sin(chimney) * R * 0.6;
  blocks.push(box(cx, cz, eaves, eaves + 3.9, 0.45, 0.45, '#8f8479'));
  if (id % 2) smoke.push({ x: cx, y: eaves + 3.9, z: cz, color: '#f1ece4' });
  lights.push({ x, y: y + 2, z, r: 11 });
}

/** Branches and leaves above a house. */
function crown({ blocks, crowns }: Grove, { x, z, floor: y, r }: Tree, id: number): void {
  const k = id ? 1 : 1.2;
  ring(5, (a, i) => {
    const b = a + id, d = 5.4 * k, px = x + cos(b) * d, pz = z + sin(b) * d;
    blocks.push(...limb([[x + 0.3, y + 9.5 + (i % 2), z, r * 0.36], [px, y + 13.2 + (i % 3) * 0.7, pz, 0.16]], 5, BARK, thin));
    crowns.push({ x: px, y: y + 13.6 + (i % 3) * 0.9, z: pz, wide: 4.4 * k, tall: 2.9 * k, color: i % 2 ? '#34552b' : '#3d6230' });
  });
  ring(4, (a, i) => crowns.push({
    x: x + cos(a + id + 0.6) * 3.2 * k, y: y + 18 + (i % 2) * 1.1, z: z + sin(a + id + 0.6) * 3.2 * k, wide: 4.1 * k, tall: 2.9 * k, color: i % 2 ? '#48702f' : '#517a35',
  }));
  if (id) crowns.push({ x, y: y + 22, z, wide: 3.4, tall: 2.6, color: '#628a3a' });
}

/** Where a broken trunk carries the house, it shows from the air. Young branches grow below it. */
function sprouts({ blocks, crowns }: Grove, { x, z, floor: y, r, hut }: Tree, id: number): void {
  ring(4, (a, i) => {
    const b = a + id * 0.9 + 0.4, d = hut + DECK + 0.6 + (i % 2), h = y - 5.2 - (i % 3) * 1.2, px = x + cos(b) * d, pz = z + sin(b) * d;
    blocks.push(...limb([[x, h - 3, z, r * 0.4], [px, h, pz, 0.15]], 5, BARK, thin));
    crowns.push({ x: px, y: h + 0.3, z: pz, wide: 2.9, tall: 1.9, color: i % 2 ? '#48702f' : '#628a3a' });
  });
}

/** Stairs wind up the middle tree. The lowest ones are for ground that falls away. */
function windingStairs({ blocks }: Grove, floor: number): void {
  const steps = 36;
  for (let i = -6; i < steps; i++) {
    const a = 1.2 + i * 0.29, h = (i + 1) * (floor - 0.9) / steps, e = 4.6;
    blocks.push(box(cos(a) * 3.5, sin(a) * 3.5, h - 0.16, h, 1.35, 0.55, PLANK, { turn: -a, thin: true }));
    if (i % 2) blocks.push(box(cos(a) * e, sin(a) * e, h, h + SCALE.rail, 0.07, 0.07, BEAM, thin));
  }
}

/** The crow's nest above all leaves of the middle tree. */
function crowsNest(out: Grove, floor: number): void {
  const { blocks, lights } = out, y = floor + 25, flat = 2.95 * cos(Math.PI / 10), half = 2.95 * sin(Math.PI / 10);
  blocks.push(
    ...limb([[0, floor + 13, 0, 1.4], [0, y, 0, 0.8]], 7, BARK), round(0, 0, y - 0.4, y, 3.1, 3.1, 10, PLANK),
    ...ring(5, (a) => limb([[cos(a) * 0.5, y - 3, sin(a) * 0.5, 0.2], [cos(a) * 2.6, y - 0.4, sin(a) * 2.6, 0.16]], 4, BEAM, thin)).flat(),
    ...ring(10, (a) => {
      const c = a + TAU / 20;
      return [box(cos(c) * 2.95, sin(c) * 2.95, y, y + 1.3, 0.08, 0.08, BEAM, thin), box(cos(a) * flat, sin(a) * flat, y + 1.05, y + 1.18, 0.05, half, PLANK, { turn: -a, thin: true })];
    }).flat(),
    ...ring(4, (a) => box(cos(a + 0.785) * 2.3, sin(a + 0.785) * 2.3, y, y + 3.6, 0.13, 0.13, BEAM, thin)),
    round(0, 0, y + 3.4, y + 6.6, 3.7, 0.15, 8, '#8d4a38'), box(0, 0, y + 6.4, y + 10, 0.09, 0.09, BEAM, thin), box(1.35, 0, y + 8.2, y + 9.8, 1.35, 0.05, '#e0a63c', thin),
  );
  lamp(out, 0, y + 2.4, 0);
  lights.push({ x: 0, y: y + 2, z: 0, r: 7 });
}

/** A rope bridge: planks that sag, two hand ropes with cords down to the planks, and a lamp half way. */
function ropeBridge(out: Grove, A: Tree, B: Tree): void {
  const { blocks } = out, a = Math.atan2(B.z - A.z, B.x - A.x), ux = cos(a), uz = sin(a), lying: Extra = { turn: -a, thin: true };
  const from = A.hut + DECK - 0.35, long = Math.hypot(B.x - A.x, B.z - A.z) - from - (B.hut + DECK - 0.35), count = Math.max(4, Math.round(long / 0.62)), span = long / count;
  const height = (k: number) => A.floor + (B.floor - A.floor) * k - long * 0.1 * 4 * k * (1 - k) - 0.05;
  for (let i = 0; i <= count; i++) {
    const k = i / count, d = from + long * k, x = A.x + ux * d, z = A.z + uz * d, y = height(k), next = height(Math.min(1, k + 1 / count));
    const low = Math.min(y, next), rise = Math.abs(next - y), up = next > y ? 1 : -1;
    blocks.push(box(x, z, y - 0.13, y, 0.25, 0.95, i % 3 ? PLANK : '#8b6746', lying));
    for (const s of [-1, 1]) {
      const sx = x - uz * s * 0.95, sz = z + ux * s * 0.95;
      // a slanting piece where the bridge climbs, a lying one where it is nearly level
      if (i < count && rise > 0.1) {
        const back = up < 0 ? span : 0;
        blocks.push(box(sx + ux * back, sz + uz * back, low + 1.15, low + 1.15 + rise, 0.055 * Math.hypot(span, rise) / rise, 0.05, ROPE, { ...lying, lean: [ux * span * up, uz * span * up] }));
      } else if (i < count) blocks.push(box(sx + ux * span / 2, sz + uz * span / 2, low + 1.12, low + 1.22 + rise * 0.5, span / 2 + 0.02, 0.05, ROPE, lying));
      if (i % 2 === 0) blocks.push(box(sx, sz, y - 0.1, y + 1.2, 0.035, 0.035, ROPE, thin));
    }
    if (i === Math.round(count / 2)) lamp(out, x - uz * 0.95, y + 1.25, z + ux * 0.95);
  }
}

export function treehouses(): Grove {
  const out = emptyGrove(), main = TREES[0];
  TREES.forEach((t, id) => {
    const { x, z, floor: y, r } = t, above: Knot[] = t.crowned ? [[x + 0.6, y + 13, z, r * 0.6], [x, y + 21, z, 0.3]] : [];
    out.blocks.push(...limb([[x, DEEP, z, r * 1.9], [x, 1.5, z, r * 1.15], [x, y * 0.6, z, r * 0.95], [x, y, z, r * 0.9], ...above], 9, BARK, { rough: 0.05 }), ...planted(x, z, r, 6));
    platform(out, t, id);
    hut(out, t, id);
    (t.crowned ? crown : sprouts)(out, t, id);
  });
  windingStairs(out, main.floor);
  crowsNest(out, main.floor);
  for (const [m, n] of BRIDGES) ropeBridge(out, TREES[m], TREES[n]);
  return out;
}

/* ---------- Heart of the wood ---------- */

/** The water of a forest pool reaches about 21 m from its middle; the trees stand just behind it. */
const HEART = { trees: 9, stand: 30 };
/** The shore of a usual forest pool. The real one differs a little, so roots reach deep and nothing stands on the ground itself. */
const shore = (x: number, z: number) => mix(-1.8, 2.8, smooth(15, 34, Math.hypot(x, z)));

/** One of the enormous trees: a is its direction from the pool, k its thickness, foot the height of its ground, tall its own. */
interface Giant { i: number; a: number; x: number; z: number; k: number; foot: number; tall: number }

function mushroom({ blocks, glow }: Grove, x: number, y: number, z: number, k: number): void {
  blocks.push(round(x, z, y - 0.6, y + 0.55 * k, 0.12 * k, 0.09 * k, 5, '#e6efe2', thin));
  glow.push(round(x, z, y + 0.5 * k, y + 0.95 * k, 0.5 * k, 0.05, 7, '#7fe8cf', thin));
}

/** Roots like walls. Those towards the pool reach into the water, and mushrooms grow on them. */
function wallRoots(out: Grove, { a, x, z, k, foot }: Giant, ground: typeof shore): void {
  ring(8, (b, j) => {
    const c = b + a + Math.PI, wet = j === 0 || j === 1 || j === 7, far = wet ? 11.5 : 8.6;
    const under = (d: number) => ground(x + cos(c) * d, z + sin(c) * d) - foot, middle = Math.max(under(6.4) + 0.9, -0.9), top = 7 + (j % 3);
    const at = (d: number, y: number, r: number): Knot => [x + cos(c) * d * k, foot + y, z + sin(c) * d * k, r];
    out.blocks.push(...limb([at(far, Math.min(-3, under(far) - 3), 0.6), at(6.4, middle, 0.95), at(2.4, top, 0.7)], 5, j % 2 ? '#54463b' : '#5d4d42'));
    if (wet || j === 2 || j === 6) for (const [d, size] of [[5.6, 1.1], [4.4, 0.7]]) mushroom(out, x + cos(c) * d * k, foot + mix(middle, top, (7.2 - d) / 4) - 0.15, z + sin(c) * d * k, size);
  });
}

/** Six great boughs with dark leaves; from those over the pool hang beards of moss. */
function boughs({ blocks, crowns }: Grove, { i, a, x, z, foot }: Giant): void {
  ring(6, (b, j) => {
    const c = b + a + Math.PI, inner = cos(b), d = inner > 0.4 ? 9.5 : 10.5, y = foot + 28 + (j % 3) * 2.4 + (inner > 0.9 ? 3 : 0), px = x + cos(c) * d, pz = z + sin(c) * d;
    blocks.push(...limb([[x, foot + 19 + (j % 3) * 1.8, z, 1.15], [x + cos(c) * d * 0.55, y - 3.2, z + sin(c) * d * 0.55, 0.75], [px, y, pz, 0.28]], 6, '#5d4d42', thin));
    crowns.push({ x: px, y: y + 0.6, z: pz, wide: 6.3, tall: 3.6, color: j % 2 ? '#28502f' : '#2f5a34' });
    if (inner > 0.3) for (let q = 0; q < 4; q++) {
      const e = 0.55 + q * 0.16, w = sin(q * 9 + j + i) * 1.4, long = 3 + ((q + i) % 3) * 1.6, top = y - 2.6 + q * 0.5;
      blocks.push(round(x + cos(c) * d * e + w * sin(c), z + sin(c) * d * e - w * cos(c), top - long, top, 0.03, 0.26, 4, '#7f9a68', thin));
    }
  });
}

/** Three tiers of leaves, leaning in over the pool. The higher, the lighter. */
function canopy({ crowns }: Grove, { i, a, x, z, foot, tall }: Giant): void {
  const tier = (n: number, inward: number, turned: number, d: number, y: number, step: number, wide: number, high: number, colors: readonly [string, string]) => ring(n, (b, j) => crowns.push({
    x: x - cos(a) * inward + cos(b + turned) * d, y: y + (j % 2) * step, z: z - sin(a) * inward + sin(b + turned) * d, wide, tall: high, color: colors[j % 2],
  }));
  tier(5, 2, i, 6, foot + 37, 2, 5.6, 3.8, ['#41733d', '#38683a']);
  tier(3, 2.6, i * 2, 3.4, foot + tall - 5.5, 1.2, 5, 3.8, ['#4f8443', '#477b40']);
  tier(1, 3, 0, 0, foot + tall - 1.5, 0, 4.2, 3.2, ['#5a8f48', '']);
}

/** A ring of enormous trees around a dark pool. The gap in the leaves is wide enough for the balloon. Its foot is the water. */
export function heart(ground = shore): Grove {
  const out = emptyGrove(), { blocks, crowns, glow, lights } = out;
  ring(HEART.trees, (a0, i) => {
    const a = a0 + sin(i * 4.1) * 0.09, stand = HEART.stand + sin(i * 2.7) * 1.8, x = cos(a) * stand, z = sin(a) * stand;
    const foot = ground(x, z), tall = 47 + ((i * 5) % 4) * 1.8, k = 1 + sin(i * 3.3) * 0.1, tree: Giant = { i, a, x, z, k, foot, tall };
    const on = (inward: number, y: number, r: number): Knot => [x - cos(a) * inward, foot + y, z - sin(a) * inward, r * k];
    blocks.push(...limb([on(0, DEEP, 6), on(0, 1.5, 4), on(-0.6, 12, 3), on(0.2, 24, 2.5), on(2.2, 36, 1.7), on(3, tall - 3, 0.4)], 10, i % 2 ? '#5d4d42' : '#66564a', { rough: 0.07 }));
    wallRoots(out, tree, ground);
    for (let j = 0; j < 9; j++) { // moss climbs the side towards the water
      const c = a + Math.PI + sin(j * 2.3) * 0.9, y = 1 + j * 1.5, r = (3.35 - y * 0.075) * k;
      crowns.push({ x: x + cos(c) * r, y: foot + y, z: z + sin(c) * r, wide: 1.0, tall: 2.1, color: j % 2 ? '#486a36' : '#54783c' });
    }
    boughs(out, tree);
    canopy(out, tree);
    for (let j = 0; j < 3; j++) { // shelves of fungus
      const c = a + Math.PI + (j - 1) * 0.45, r = 3.3 * k, y = foot + 3.4 + j * 1.5 + (i % 2);
      glow.push(round(x + cos(c) * r, z + sin(c) * r, y, y + 0.32, 1.05, 0.65, 7, '#7fe8cf', thin));
    }
    lights.push({ x: x - cos(a) * 5, y: foot + 2.5, z: z - sin(a) * 5, r: 8 });
  });
  return out;
}

/* ---------- Small places ---------- */

const LOG = '#7a5a42', CUT = '#d2ab7a', EMBER = '#ff8a3a';

/** One smoking kiln under earth, a hut of poles and turf, and a pile of wood. */
export function charcoal(): Grove {
  const blocks: Block[] = [], glow: Block[] = [], K = { x: -6.5, z: -1 }, H = { x: 6.5, z: 1 };
  blocks.push(round(K.x, K.z, DEEP, 2.1, 6.6, 5.9, 12, '#5b4a3b', { rough: 0.04 }), round(K.x, K.z, 2.1, 4.1, 5.9, 4, 12, '#66533f', { rough: 0.04 }), round(K.x, K.z, 4.1, 5.5, 4, 1.3, 12, '#4d4036', { rough: 0.04 }));
  glow.push(round(K.x, K.z, 5.45, 5.6, 0.8, 0.8, 8, EMBER, thin));
  blocks.push(round(H.x, H.z, DEEP, 5.2, 5.7, 2.75, 10, '#58713b', { taper: [0.48, 0.48], rough: 0.02 }), round(H.x, H.z, 5.2, 8.8, 2.75, 0.4, 10, '#667f42', { rough: 0.02 }));
  ring(8, (a) => blocks.push(...limb([[H.x + cos(a + 0.4) * 4.35, 0, H.z + sin(a + 0.4) * 4.35, 0.17], [H.x + cos(a + 0.4) * 2.95, 5.2, H.z + sin(a + 0.4) * 2.95, 0.15], [H.x - cos(a + 0.4) * 0.3, 9.9, H.z - sin(a + 0.4) * 0.3, 0.1]], 5, BEAM, thin)));
  blocks.push(box(H.x, H.z + 3.6, DEEP, 3.7, 1.4, 1.5, '#8a6a4e'), box(H.x, H.z + 5.14, 0, SCALE.door, SCALE.doorHalf, 0.12, '#5a3c2b', thin));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) { const x = -0.6 + (i - (4 - j) / 2) * 0.8, y = j * 0.7; blocks.push(box(x, 8.5, y - (j ? 0 : 3), y + 0.66, 0.36, 1.7, (i + j) % 2 ? LOG : '#6b4d39'), box(x, 8.5, y + 0.09, y + 0.57, 0.27, 1.76, CUT, thin)); }
  return { blocks, crowns: [], glow, lights: [{ x: K.x, y: 5.6, z: K.z, r: 7 }], smoke: [{ x: K.x, y: 5.6, z: K.z, color: '#eceef2' }] };
}

/**
 * Stairs between two plain walls down to a dark gate. Landmarks cannot dig into the land, so the way down begins on top
 * of a low bank of grass and ends at the height of the ground.
 */
export function stairway(): Grove {
  const blocks: Block[] = [], glow: Block[] = [], lights: Light[] = [], RIM = 4.7, FLOOR = 1, STONE = '#7f7a74', LIGHT = '#8f8a82', TURF = '#446638';
  // the bank: one piece on each side
  for (const s of [-1, 1]) blocks.push(box(s * 8.6, 0.5, DEEP, 0, 5.4, 14.5, TURF), box(s * 8.6, 0.5, 0, RIM - 0.25, 5.4, 14.5, TURF, { taper: [0.2, 0.62], lean: [-s * 4.3, 0] }));
  blocks.push(box(0, -12.4, DEEP, 0, 13.8, 4.6, '#3f5f34'), box(0, 14.2, DEEP, 0, 13.8, 5.2, '#4b6d3b'), box(0, -12.4, 0, RIM - 0.3, 13.8, 4.6, '#3f5f34', { taper: [0.36, 0.25], lean: [0, 3.4] }), box(0, 14.2, 0, RIM - 0.3, 13.8, 5.2, '#4b6d3b', { taper: [0.36, 0.2], lean: [0, -4.1] }));
  blocks.push(...[-1, 1].map((s) => box(s * 3.6, 0.6, DEEP, RIM + 0.35, 0.6, 9, STONE, { rough: 0.02 })), box(0, 0.6, DEEP, FLOOR, 3.1, 9, '#5d5a57'));
  const steps = 12; for (let i = 0; i < steps; i++) blocks.push(box(0, 9.1 - i * 0.95, FLOOR - 0.3, RIM - 0.2 - i * ((RIM - FLOOR) / steps), 3, 0.5, i % 2 ? STONE : LIGHT));
  // the gate
  blocks.push(box(0, -8.4, DEEP, RIM + 1.4, 4.2, 1.5, STONE, { rough: 0.02 }), box(0, -6.86, FLOOR, FLOOR + 3.6, 1.5, 0.1, '#0b0b10', thin), box(0, -6.8, FLOOR + 3.6, FLOOR + 4.3, 2.3, 0.35, LIGHT), ...[-1, 1].map((s) => box(s * 1.9, -6.8, FLOOR, FLOOR + 3.6, 0.4, 0.3, LIGHT)));
  for (const s of [-1, 1]) { blocks.push(round(s * 2.65, -6.2, FLOOR, FLOOR + 1.9, 0.1, 0.13, 5, '#3a3638', thin)); glow.push(round(s * 2.65, -6.2, FLOOR + 1.9, FLOOR + 2.7, 0.26, 0.04, 5, '#ffb04a', thin)); }
  lights.push({ x: 0, y: 2.8, z: -5.6, r: 7 });
  return { blocks, crowns: [], glow, lights, smoke: [] };
}
