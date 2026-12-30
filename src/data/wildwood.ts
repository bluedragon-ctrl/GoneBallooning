import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown, type Knot } from './blocks';
import type { Light, Smoke } from './landmarks';
import { SCALE } from './scale';
import { mix, smooth } from '../sim/math';

/** Large landmarks of the Wild wood that are made of many pieces. */
interface Grove { blocks: Block[]; crowns: Crown[]; glow: Block[]; lights: Light[]; smoke: Smoke[] }

const BEAM = '#6b4a35';

const emptyGrove = (): Grove => ({ blocks: [], crowns: [], glow: [], lights: [], smoke: [] });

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
