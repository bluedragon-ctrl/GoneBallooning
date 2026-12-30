import { TAU } from '../sim/math';
import { box, cos, DEEP, limb, round, sin, thin, type Block } from './blocks';
import { SCALE } from './scale';
import { BEAM, OLD, panel, STONE, TILES } from './timber';

/* Old walls in the woods and meadows, with ivy on them. */

const PALE = '#b3a596', EDGE = '#978a7d', IVY = ['#5f7f3a', '#6c8c42', '#53712f'], SLIT = '#3b3f48';

/** Ivy that hangs down a wall from y; along x if the wall looks along z. */
const ivy = (x: number, z: number, y: number, long: number, alongX: boolean, i = 0, wide = 5): Block[] => Array.from({ length: wide }, (_, k) => {
  const u = (k - (wide - 1) / 2) * 0.85, l = long * [0.42, 0.8, 1, 0.62, 0.3][(k + i) % 5], deep = k % 2 ? 0.2 : 0.3, sway = ((k * 7 + i) % 3 - 1) * 0.35;
  return box(x + (alongX ? u : 0), z + (alongX ? 0 : u), y - l, y + 0.3 + (k % 3) * 0.25, alongX ? 0.17 : deep, alongX ? deep : 0.17, IVY[(i + k) % 3], { thin: true, rough: 0.12, taper: alongX ? [3.4, 1.3] : [1.3, 3.4], lean: alongX ? [sway, 0] : [0, sway] });
});

/* ---------- Leaning tower: weathered stone, slits and a steep cap ---------- */

const LEAN = 0.17;
/** Its top, for the raven. */
export const LEANING_TOP = [46.2 * LEAN - 3, 57.2, 0] as const;
export function leaning(): Block[] {
  const at = (y: number) => y * LEAN - 3, tones = [STONE, PALE, '#9e9184'], blocks: Block[] = [round(0, 0, DEEP, 1, 10, 9.5, 12, OLD, { rough: 0.03 })];
  for (let i = 0; i < 6; i++) {
    const y = 1 + i * 7.5, top = i === 5 ? 45 : y + 7.5, r = i === 5 ? 5.2 : 6.6, n = 2 * i;
    blocks.push(round(at(y), 0, y, top, r, r, 12, tones[0], { lean: [(top - y) * LEAN, 0], bands: [0, 1, 2].map((k) => tones[(k + n) % 3]) }));
    if (i) for (let k = 0; k < 4; k++) {
      const a = (k + (n % 2) / 2) * (TAU / 4) + TAU / 24;
      blocks.push(box(at(y) + (top - y) * LEAN * 0.5 + cos(a) * r * 0.99, sin(a) * r * 0.99, y + 2.6, y + 4.7, 0.12, 0.27, SLIT, { ...thin, turn: -a }));
    }
    blocks.push(round(at(y), 0, y, y + 1, r + 1, r + 1, 12, OLD, { lean: [LEAN, 0] }));
  }
  const x = at(46.2);
  blocks.push(
    round(at(45), 0, 45, 46.2, 6, 6, 12, OLD, { lean: [1.2 * LEAN, 0] }), box(-2.6, 6.6, 1, 1 + SCALE.door, SCALE.doorHalf, 0.14, '#6b4a35', thin),
    round(x, 0, 46.1, 46.7, 5.2, 5.2, 12, BEAM), round(x, 0, 46.5, 48.5, 6, 5.4 * 0.72, 12, TILES[1]), round(x, 0, 48.5, 57.2, 5.4 * 0.72, 0.15, 12, TILES[0]),
    ...ivy(0.9, 6.6, 15.8, 6.5, true, 1, 6), ...ivy(2.6, 6.6, 30.7, 5, true, 3, 5),
  );
  return blocks;
}

/* ---------- Abbey ruin: a pointed window, pointed arches along the nave, broken walls under ivy ---------- */

/** What lies between a pointed arch and the walls beside it, as two halves; the arch is `half` wide to each side. along = which way it spans. */
function pointed(x: number, z: number, from: number, half: number, outer: number, top: number, deep: number, color: string, along: 'x' | 'z', sides: readonly number[] = [-1, 1]): Block[] {
  const R = 2 * half, high = R * Math.sqrt(3) / 2, steps = [0, 0.3, 0.55, 0.78, 0.92, 1].map((k) => k * high), inner = (h: number) => Math.max(0, Math.sqrt(Math.max(0, R * R - h * h)) - half), out: Block[] = [];
  const add = (s: number, y0: number, y1: number, a: number, b: number) => {
    const w0 = (outer - a) / 2, w1 = (outer - b) / 2, c0 = s * (outer + a) / 2, c1 = s * (outer + b) / 2;
    out.push(along === 'x' ? box(x + c0, z, y0, y1, w0, deep, color, { taper: [w1 / w0, 1], lean: [c1 - c0, 0] }) : box(x, z + c0, y0, y1, deep, w0, color, { taper: [1, w1 / w0], lean: [0, c1 - c0] }));
  };
  for (const s of sides) { for (let i = 1; i < steps.length; i++) add(s, from + steps[i - 1], from + steps[i], inner(steps[i - 1]), inner(steps[i])); if (top > from + high) add(s, from + high, top, 0, 0); }
  return out;
}
export function abbey(): Block[] {
  const blocks: Block[] = [], HZ = 1.5;
  // west front: one great window, a gable that lost a corner
  for (const s of [-1, 1]) blocks.push(box(s * 7.9, 0, DEEP, 14, 3.1, HZ, s < 0 ? STONE : PALE, { rough: 0.02 }), box(s * 10.4, 1.4, DEEP, 16, 1.1, 2.1, OLD, { taper: [0.7, 0.55], lean: [0, -0.8] }));
  blocks.push(box(0, 0, DEEP, 3.2, 5, 1.45, OLD), box(0, 0, 3.2, 3.7, 5, 1.75, PALE), ...pointed(0, 0, 14, 4.8, 11, 24, HZ, STONE, 'x'));
  blocks.push(box(-3.1, 0, 24, 31, 7.9, HZ - 0.05, STONE, { taper: [0.36, 1], lean: [2.9, 0], rough: 0.03 }), box(0.2, 0, 31, 35, 2.6, HZ - 0.1, PALE, { taper: [0.3, 1], lean: [-0.2, 0], rough: 0.05 }), box(6.4, 0, 24, 27.4, 2.8, HZ - 0.1, OLD, { taper: [0.45, 0.9], lean: [-1.4, 0], rough: 0.1 }), box(9.6, 0, 24, 25.6, 1.1, 1.2, STONE, { taper: [0.6, 0.7], rough: 0.12 }));
  // what is left of the stone bars in the window, and its frame
  blocks.push(...[-1.7, 1.7].map((x, i) => box(x, 0, 3.7, i ? 9.5 : 16.2, 0.28, 0.4, PALE, thin)), ...pointed(-3.25, 0, 13.6, 1.4, 1.75, 15.9, 0.35, PALE, 'x').map((q) => ({ ...q, ...thin })), ...pointed(0, 0, 13.6, 1.45, 1.75, 16, 0.35, PALE, 'x', [-1]).map((q) => ({ ...q, ...thin })));
  // the nave: pillars, and pointed arches between some of them
  for (const s of [-1, 1]) {
    ([[8, s < 0 ? 15.5 : 12], [17, 15.5], [26, s < 0 ? 9 : 15.5], [35, 6]] as const).forEach(([z, h], i) => {
      const whole = h > 15;
      blocks.push(box(s * 9.6, z, DEEP, 1, 1.75, 1.75, OLD), box(s * 9.6, z, 1, h, 1.2, 1.2, i % 2 ? PALE : STONE, whole ? {} : { rough: 0.05, taper: [0.9, 0.95] }));
      if (whole) blocks.push(box(s * 9.6, z, 9.2, 9.8, 1.5, 1.5, EDGE)); else blocks.push(box(s * 9.5, z + 0.2, h, h + 1.3, 1, 0.8, OLD, { rough: 0.15, taper: [0.5, 0.6] }));
    });
    const z = s < 0 ? 12.5 : 21.5;
    blocks.push(...pointed(s * 9.6, z, 9.8, 3.3, 3.3, 9.8 + 5.72, 1.1, s < 0 ? STONE : PALE, 'z').filter((q) => q.half[1] > 0.02), box(s * 9.6, z, 15.5, 17, 1.15, 5.2, OLD, { rough: 0.05, taper: [1, 0.8] }));
    blocks.push(box(s * 9.6, s < 0 ? 21.5 : 12.5, DEEP, 3.6, 0.9, 3.6, OLD, { rough: 0.06, taper: [0.9, 0.85] }), box(s * 9.6, 30.5, DEEP, 1.8, 0.9, 3.2, OLD, { rough: 0.1, taper: [0.8, 0.6] }));
  }
  // the bell tower beside it, open at the top
  const x = -14.6, z = -1;
  blocks.push(box(x, z, DEEP, 9, 3.4, 3.4, STONE, { bands: [OLD, STONE] }), box(x, z, 9, 9.6, 3.55, 3.55, EDGE), box(x, z, 9.6, 21, 3.1, 3.1, PALE), box(x, z, 21, 21.6, 3.35, 3.35, EDGE));
  blocks.push(...([[-1, -1, 31], [-1, 1, 28.5], [1, -1, 26.5], [1, 1, 23.8]] as const).map(([a, b, h]) => box(x + a * 2.3, z + b * 2.3, 21.6, h, 0.8, 0.8, STONE, { rough: 0.05, taper: [0.85, 0.85] })), box(x - 2.4, z, 26.5, 28.4, 0.6, 1.7, OLD, { rough: 0.06 }), box(x, z - 2.4, 24.4, 26.2, 1.7, 0.6, OLD, { rough: 0.06 }));
  for (const y of [4.5, 14]) for (const [u, v, side] of [[0, 1, 'front'], [0, -1, 'back'], [-1, 0, 'left'], [1, 0, 'right']] as const) blocks.push(panel(x + u * (y < 9 ? 3.4 : 3.1), z + v * (y < 9 ? 3.4 : 3.1), y, 2.9, 0.45, side, SLIT, 0.12), box(x + u * (y < 9 ? 3.4 : 3.1), z + v * (y < 9 ? 3.4 : 3.1), y + 2.9, y + 3.6, u ? 0.12 : 0.45, u ? 0.45 : 0.12, SLIT, { ...thin, taper: u ? [1, 0.05] : [0.05, 1] }));
  // fallen stones and ivy
  [[3, 6, 1.1], [-3.5, 14, 0.8], [5, 24, 1.3], [-2, 33, 0.9], [14, 5, 1.2], [15, 27, 0.9], [-15, 24, 1]].forEach(([a, b, h], i) => blocks.push(box(a, b, -3, h, 0.9 + (i % 3) * 0.35, 0.8, i % 2 ? STONE : OLD, { rough: 0.12, turn: i * 1.1 })));
  blocks.push(...ivy(7.8, 1.65, 25, 13, true, 0, 6), ...ivy(-9.4, 1.7, 13, 8, true, 1, 4), ...ivy(-6.5, -1.65, 27, 15, true, 2, 7), ...ivy(-8.4, 13, 16.8, 5, false, 1, 5), ...ivy(8.4, 20, 16.8, 7, false, 2, 5), ...ivy(x, z + 3.35, 21.5, 8, true, 0, 5), ...ivy(x - 3.3, z, 21.5, 11, false, 1, 6));
  blocks.push(...limb([[0.6, 3.6, 0.2, 0.18], [1, 5.6, 0.4, 0.12]], 5, BEAM, thin), round(1, 0.4, 5.2, 7.6, 1.1, 0.4, 6, IVY[1], { thin: true, rough: 0.15 }));
  return blocks;
}
