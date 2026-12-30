import { box, cos, DEEP, limb, round, sin, thin, type Block } from '../src/data/blocks';
import type { Structure } from '../src/data/countryside';
import { landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { BEAM, chimney, door, foot, frame, OLD, pane, panel, PLANK, PLASTER, roof, SHINGLES, start, STONE, STRAW, TILES, WOOD, type Building, type Look } from '../src/data/timber';

/* Drafts of six older landmarks with small changes, so that they match the villages. All keep the room of those in the game. */

const PALE = '#b3a596', IVY = ['#5f7f3a', '#6c8c42', '#53712f'], SLIT = '#3b3f48', TAU = Math.PI * 2;
const of = (id: LandmarkId) => landmarkKind(id).blocks;
/** Puts blocks made around the middle to a place, turned and sunk or raised. */
const put = (blocks: readonly Block[], x: number, z: number, turn = 0, up = 0): Block[] => {
  const c = cos(turn), s = sin(turn), at = (u: number, v: number): [number, number] => [u * c + v * s, -u * s + v * c];
  return blocks.map((b) => { const [u, v] = at(b.x, b.z); return { ...b, x: x + u, z: z + v, y: b.y + up, top: b.top + up, turn: (b.turn ?? 0) + turn, ...(b.lean && { lean: at(...(b.lean as [number, number])) }) }; });
};
const all = (b: Building) => [...b.blocks, ...b.windows];
/** Ivy that hangs down a wall from y; along x if the wall looks along z. */
const ivy = (x: number, z: number, y: number, long: number, alongX: boolean, i = 0, wide = 5): Block[] => Array.from({ length: wide }, (_, k) => {
  const u = (k - (wide - 1) / 2) * 0.85, l = long * [0.42, 0.8, 1, 0.62, 0.3][(k + i) % 5], deep = k % 2 ? 0.2 : 0.3, sway = ((k * 7 + i) % 3 - 1) * 0.35;
  return box(x + (alongX ? u : 0), z + (alongX ? 0 : u), y - l, y + 0.3 + (k % 3) * 0.25, alongX ? 0.17 : deep, alongX ? deep : 0.17, IVY[(i + k) % 3], { thin: true, rough: 0.12, taper: alongX ? [3.4, 1.3] : [1.3, 3.4], lean: alongX ? [sway, 0] : [0, sway] });
});

/* ---------- Lighthouse: the keeper lives in a house like those of the villages ---------- */

function keeper({ wall, roof: cover }: Look): Building {
  const b = start(5, 4, [1, 4]), top = 5.4;
  foot(b, 0, 0, 4, 3.2); b.blocks.push(box(0, 0, 0.9, top, 4, 3.2, wall));
  const ridge = roof(b, 0, 0, top, 4, 3.2, cover, wall);
  frame(b, 3.2, 'front', [-3.85, -0.6, 3.85], 0.9, top - 0.2); frame(b, -3.2, 'back', [-3.85, 0, 3.85], 0.9, top - 0.2);
  chimney(b, -1.6, -3.7, ridge + 0.6, 0.6);
  door(b, 1.5, 3.2); pane(b, -2.3, 3.2, 2, 'front'); pane(b, -4, 0, 2, 'left', 0.5);
  return b;
}
export const lighthouse = (): Structure => ({
  blocks: [...of('lighthouse').filter((b) => b.x >= -5).map((b) => (b.color === '#b5523c' ? { ...b, color: TILES[1] } : b)), ...put(all(keeper({ wall: PLASTER[0], roof: SHINGLES[0] })), -10.2, -0.6, 0, 3.2)],
});

/* ---------- Leaning tower: weathered stone, slits and a steep cap ---------- */

export function leaning(): Structure {
  const old = of('leaning'), body = old.filter((b) => b.sides && b.color !== '#b5523c'), blocks: Block[] = [];
  const cap = old.find((b) => b.color === '#b5523c')!, [first, ...rest] = body;
  blocks.push({ ...first, rough: 0.03 });
  rest.forEach((b, i) => {
    const tier = b.top - b.y > 3;
    blocks.push(tier ? { ...b, bands: [STONE, PALE, '#9e9184'].map((_, k, q) => q[(k + i) % 3]) } : { ...b, color: OLD });
    if (tier) for (let k = 0; k < 4; k++) {
      const a = (k + (i % 2) / 2) * (TAU / 4) + TAU / 24, side = b.half[0] * 0.99;
      if (i > 1) blocks.push(box(b.x + (b.lean?.[0] ?? 0) * 0.5 + cos(a) * side, b.z + (b.lean?.[1] ?? 0) * 0.5 + sin(a) * side, b.y + 2.6, b.y + 4.7, 0.12, 0.27, SLIT, { ...thin, turn: -a }));
    }
  });
  const r = cap.half[0];
  blocks.push(...old.filter((b) => !b.sides && b.y < 3)); // the door
  blocks.push(round(cap.x, cap.z, cap.y - 0.1, cap.y + 0.5, r - 0.2, r - 0.2, 12, BEAM), round(cap.x, cap.z, cap.y + 0.3, cap.y + 2.3, r + 0.6, r * 0.72, 12, TILES[1]), round(cap.x, cap.z, cap.y + 2.3, cap.y + 11, r * 0.72, 0.15, 12, TILES[0]));
  blocks.push(...ivy(0.9, 6.6, 15.8, 6.5, true, 1, 6), ...ivy(2.6, 6.6, 30.7, 5, true, 3, 5));
  return { blocks };
}

/* ---------- Shepherd's hut: low walls of field stones, timber above, a deep roof of straw ---------- */

export function shepherd(): Structure {
  const b = start(6, 5, [0, 4]), top = 5.4, wall = PLASTER[1], hx = 5, hz = 3.5;
  b.blocks.push(box(0, 0, DEEP, 1.9, hx + 0.2, hz + 0.2, STONE, { rough: 0.025 }), box(0, 0, 1.9, top, hx, hz, wall));
  const ridge = roof(b, 0, 0, top, hx, hz, STRAW[0], PLANK);
  frame(b, hz, 'front', [-4.85, -1.7, 1.7, 4.85], 1.9, top - 0.2); frame(b, -hz, 'back', [-4.85, 0, 4.85], 1.9, top - 0.2);
  for (const s of [-1, 1]) frame(b, s * hx, s < 0 ? 'left' : 'right', [-3.35, 0, 3.35], 1.9, top - 0.2);
  chimney(b, 3, -4.1, ridge + 0.8);
  door(b, 0, hz + 0.2); for (const x of [-3.3, 3.3]) pane(b, x, hz, 2.5, 'front', 0.5); pane(b, hx, 0, 2.5, 'right', 0.5);
  // crook, bench and trough beside the door
  b.blocks.push(box(-3.3, 4.6, 0.75, 0.95, 1.5, 0.35, PLANK, thin), ...[-1, 1].map((s) => box(-3.3 + s * 1.1, 4.6, -1, 0.75, 0.14, 0.3, WOOD, thin)), box(4.4, 5.4, -1, 0.9, 1.5, 0.55, WOOD, { ...thin, taper: [1.05, 1.15] }));
  // pen and haystack as they are
  return { blocks: [...all(b), ...of('shepherd').filter((q) => q.x > 6 || q.x < -7)] };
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
export function abbey(): Structure {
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
  return { blocks };
}
const EDGE = '#978a7d';

/* ---------- Sunken village: one of our villages, drowned long ago ---------- */

export function sunkenVillage(): Structure {
  const BED = -11, covers = [SHINGLES[0], TILES[1], '#7f7a5c', SHINGLES[1]], blocks: Block[] = [];
  const home = (x: number, z: number, turn: number, ridge: number, i: number, open = false) => {
    const b = start(1, 1, [0, 0]), hz = 4.1, e = ridge - hz * 1.5, hx = 5.6;
    b.blocks.push(box(0, 0, BED - 2, e, hx, hz, PLASTER[i % 4]));
    if (open) {
      for (const u of [-5.4, -2.7, 0, 2.7, 5.4]) for (const v of [-1, 1]) b.blocks.push(box(u, v * 4.3, e, ridge, 0.17, 0.17, BEAM, { ...thin, lean: [0, -v * 4.2] }));
      b.blocks.push(box(0, 0, ridge - 0.3, ridge + 0.1, 5.8, 0.2, BEAM), ...[-1, 1].map((v) => box(0, v * 2.3, ridge - 3.4, ridge - 3.1, 5.6, 0.14, BEAM, thin)), box(-3.6, -1.1, e, ridge - 0.6, 1.9, 3.2, SHINGLES[1], { taper: [1, 0.05], lean: [0, 1], rough: 0.03 }));
    } else roof(b, 0, 0, e, hx, hz, covers[i % 4], PLASTER[i % 4], 'x', 1.5);
    frame(b, hz, 'front', [-5.4, -1.8, 1.8, 5.4], e - 4, e); frame(b, -hz, 'back', [-5.4, 0, 5.4], e - 4, e);
    for (const u of [-3.6, 3.6]) for (const s of ['front', 'back'] as const) pane(b, u, s === 'front' ? hz : -hz, e - 2.6, s, 0.5);
    b.blocks.push(box(hx + 0.5, -0.8, BED - 2, ridge + 1.3, 0.75, 0.75, OLD, { rough: 0.03 }));
    blocks.push(...put(all(b), x, z, turn));
  };
  home(-6, 17, 0.25, 5.4, 0); home(12, 19, -0.35, 3.6, 1, true); home(27, 8, 1.2, 4.9, 1); home(23, -12, 0.5, 2.4, 3); home(5, -18, -0.15, 5.8, 2); home(-14, -19, 0.7, 3.2, 1); home(-30, -9, 1.45, 4.5, 0); home(-29, 13, -0.5, 1.4, 3);
  // church tower as it was, its nave under a steeper roof; the trees stay
  const old = of('sunkenVillage'), i = old.findIndex((b) => b.x === 1.2);
  blocks.push(...old.slice(0, i).map((b) => (b.color === '#6f7f78' ? { ...b, color: '#6b6a5f' } : b)), ...old.filter((b) => b.color === '#8d8278'));
  const b = start(1, 1, [0, 0]);
  b.blocks.push(box(1.2, 0, BED - 2, 0.2, 11, 5.6, '#b3a596')); roof(b, 1.2, 0, 0.2, 11, 5.6, SHINGLES[0], STONE, 'x', 1.6);
  for (const x of [-6, -2, 2, 6]) for (const z of [5.65, -5.65]) b.blocks.push(box(1.2 + x, z, -5.6, -1.4, 0.8, 0.12, '#4a5666', thin));
  blocks.push(...all(b));
  return { blocks };
}

/* ---------- Snowmen: a straw hat instead of the hat of a gentleman ---------- */

export function snowmen(): Structure {
  const blocks: Block[] = [], old = of('snowmen'), brim = old.find((b) => b.color === '#4a3f3c')!;
  for (const b of old) {
    if (b.color === '#4a3f3c' || b.color === '#554845' || (b.y > brim.y && b.color === '#c8402f' && Math.abs(b.x) < 0.5)) continue;
    blocks.push(b.color === '#8d99a0' ? { ...b, color: '#8a6248' } : b.color === '#6f7a80' ? { ...b, color: '#6b4a35' } : b); // a bucket of wood
  }
  const { x, z, y } = brim, k = 1.35, straw = (a: number, b: number, r: number, u: number, c: string, back = 0) => round(x, z - back, y + a * k, y + b * k, r * k, u * k, 10, c, { ...thin, lean: [0, -0.1 * k] });
  blocks.push(straw(-0.1, 0.06, 0.98, 0.72, '#c2a566'), straw(0.04, 0.34, 0.5, 0.42, '#b99a5c', 0.06), straw(0.34, 0.55, 0.42, 0.14, '#c2a566', 0.14), straw(0.06, 0.16, 0.53, 0.5, '#8f4636', 0.06));
  return { blocks };
}
export const TOUCH_UPS: Partial<Record<LandmarkId, () => Structure>> = { lighthouse, leaning, shepherd, abbey, sunkenVillage, snowmen };
