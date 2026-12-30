import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Extra } from './blocks';
import type { Ribbon } from './landmarks';
import { SCALE } from './scale';

/* Landmarks of the Dry steppe that are made of many pieces. */

const ROCK = ['#a69a8b', '#94897c', '#b5aa99'], TURF = '#a3a066', TURFDARK = '#95955f';
const CLAY = ['#c79d70', '#bd9166', '#d2ab7e'], CLAYDARK = '#a57c57', HOLE = '#5d4638', BRICK = '#cfae83', BRICKDARK = '#b8946b';
const TEAL = '#2fa3ad', TEALPALE = '#5cc0c0', BLUE = '#2b62a8', CREAM = '#efe2c0', GOLD = '#e0ac48', WOOD = '#6f4f3a';
type Point = readonly [number, number];

/** Moves pieces to a place and turns them there, as Block.turn does. */
export const put = (blocks: Block[], x: number, z: number, a = 0, y = 0): Block[] => {
  const c = cos(a), s = sin(a), spin = ([u, v]: Point): Point => [u * c + v * s, -u * s + v * c];
  return blocks.map((b) => { const [u, v] = spin([b.x, b.z]); return { ...b, x: x + u, z: z + v, y: b.y + y, top: b.top + y, turn: (b.turn ?? 0) + a, ...(b.lean ? { lean: spin(b.lean) } : {}) }; });
};
/** Half the width of a pointed arch at t, from its spring (0) to its point (1). */
const arch = (t: number) => 1 - t ** 1.9;
const STEPS = [0, 0.3, 0.52, 0.7, 0.86, 1];
/** A wall along x with a pointed opening: half width of wall and opening, where the arch springs, its point, and the top. */
const portal = (W: number, top: number, w: number, spring: number, point: number, d: number, color: string, more: Extra = {}): Block[] => {
  const out: Block[] = [box(0, 0, point, top, W, d, color, more)];
  for (const s of [-1, 1]) {
    out.push(box((s * (W + w)) / 2, 0, DEEP, spring, (W - w) / 2, d, color, more));
    for (let i = 1; i < STEPS.length; i++) {
      const a = w * arch(STEPS[i - 1]), b = w * arch(STEPS[i]), y = (t: number) => spring + (point - spring) * t;
      out.push(box((s * (W + a)) / 2, 0, y(STEPS[i - 1]), y(STEPS[i]), (W - a) / 2, d, color, { ...more, taper: [(W - b) / (W - a), 1], lean: [(s * (b - a)) / 2, 0] }));
    }
  }
  return out;
};
/** A flat pointed panel on a wall that looks along z. */
const niche = (x: number, z: number, y: number, w: number, spring: number, point: number, color: string, d = 0.12): Block[] => [
  box(x, z, y, y + spring, w, d, color, thin),
  ...STEPS.slice(1).map((t, i) => { const a = arch(STEPS[i]), b = Math.max(0.02, arch(t)); return box(x, z, y + spring + (point - spring) * STEPS[i], y + spring + (point - spring) * t, w * a, d, color, { ...thin, taper: [b / a, 1] }); }),
];

/* ---------- Stone cairn ---------- */

/** Ribbons on the pole, and shorter ones on the branches around it. */
export const CAIRN_RIBBONS: readonly Ribbon[] = ([[0, 9.7, 0, 3.2], [0, 8.9, 0, 3.6], [0, 8.1, 0, 3], [0, 7.3, 0, 3.4], [0, 6.5, 0, 2.8], [0, 5.7, 0, 3], [0.65, 6.7, 0.35, 2], [-0.65, 6.4, 0.3, 2.2], [0.2, 6.8, -0.7, 1.9]] as const).map(([x, y, z, long]) => ({ x, y, z, long }));
/** A heap of stones that every traveller adds to, with four small ones in line. */
export function cairn(): Block[] {
  const out: Block[] = [];
  // a heap of field stones in uneven courses
  const heap = (x: number, z: number, r: number, tall: number, rows: number, least: number) => {
    for (let j = 0; j < rows; j++) {
      const k = j / rows, q = r * (1 - k * 0.8), n = Math.max(least, Math.round(q * 2)), h = tall / rows, size = (Math.PI * q) / n;
      out.push(...ring(n, (a, i) => {
        const b = a + j * 0.9 + sin(i * 7 + j) * 0.08, u = q + sin(i * 5.3 + j * 2) * 0.22, s = size * (1.12 + 0.2 * sin(i * 3.7 + j * 1.3)), y = k * tall + sin(i * 4.1 + j) * 0.12;
        return round(x + cos(b) * u, z + sin(b) * u, j ? y - 0.15 : -2, y + h * (0.95 + 0.35 * Math.abs(sin(i * 2.9 + j))), s * 1.1, s * 0.66, 5, ROCK[(i * 2 + j) % 3], { turn: i * 1.7 + j, rough: 0.16 });
      }));
    }
    out.push(round(x, z, tall * 0.8, tall * 1.08, r * 0.3, r * 0.12, 6, ROCK[2], { rough: 0.12 }));
  };
  // a core that fills the gaps of the great heap
  out.push(round(0, 0, DEEP, 4.1, 4.6, 1.2, 9, ROCK[1], { rough: 0.05 }));
  heap(0, 0, 5.6, 4.4, 4, 5);
  for (const [x, z, r, h] of [[-12, 1, 1.8, 1.6], [12, -1, 1.9, 1.7], [-18, 1.6, 1.4, 1.2], [18, -1.6, 1.4, 1.1]] as const) heap(x, z, r, h, 1, 3);
  // the pole, and leaning branches around it
  out.push(...limb([[0, 3.5, 0, 0.22], [0.1, 7, 0, 0.18], [0, 10.3, 0, 0.1]], 6, WOOD, thin), round(0, 0, 10.2, 10.7, 0.28, 0.09, 6, GOLD, thin));
  out.push(...ring(6, (a, i) => box(cos(a) * 0.7, sin(a) * 0.7, 3.7, 6.5 + (i % 3) * 0.5, 0.09, 0.09, WOOD, { ...thin, lean: [cos(a) * 0.8, sin(a) * 0.8] })));
  return out;
}

/* ---------- Burial mound ---------- */

/** A stone figure of a warrior or a woman, holding a cup before the belly. Looks along z. `tall` includes the head. */
const figure = (tall: number, i: number, wide = 1): Block[] => {
  const k = tall / 4.1, c = ROCK[[2, 0, 1][i % 3]], dark = '#837869', w = 0.78 * k * wide, d = 0.52 * k;
  const oval = (y: number, top: number, hx: number, hz: number, ux: number, uz: number, z = 0, color = c, more: Extra = {}): Block => ({ x: 0, z, y: y * k, top: top * k, half: [hx, hz], taper: [ux / hx, uz / hz], sides: 8, color, turn: Math.PI / 8, ...more });
  // turned by half a side, so that a flat face looks ahead
  const flat = (b: Block): Block => ({ ...b, turn: 0 });
  return [
    flat({ ...oval(0, 1.5, w * 0.92, d, w * 0.94, d), y: DEEP }), flat(oval(1.5, 2.45, w * 0.94, d, w * 1.12, d * 1.04)), flat(oval(2.45, 2.85, w * 1.12, d * 1.04, w * 0.52, d * 0.7)),
    // head, with long hair or a round cap
    flat(oval(2.75, 3.2, 0.34 * k, 0.36 * k, 0.5 * k, 0.48 * k, 0.04 * k)), flat(oval(3.2, 3.7, 0.5 * k, 0.48 * k, 0.48 * k, 0.46 * k, 0.04 * k)),
    ...(i % 2 ? [flat(oval(3.64, 3.9, 0.53 * k, 0.5 * k, 0.44 * k, 0.42 * k, 0.02 * k, dark)), flat(oval(3.9, 4.1, 0.44 * k, 0.42 * k, 0.16 * k, 0.16 * k, 0.02 * k, dark))] : [flat(oval(3.64, 3.95, 0.5 * k, 0.47 * k, 0.24 * k, 0.24 * k, 0.03 * k)), box(0, -0.42 * k, 1.9 * k, 3.7 * k, 0.24 * k, 0.16 * k, dark, thin)]),
    // brow and nose in one, eyes, beard
    box(0, 0.47 * k, 3.5 * k, 3.6 * k, 0.32 * k, 0.09 * k, c, thin), box(0, 0.5 * k, 3.2 * k, 3.55 * k, 0.06 * k, 0.1 * k, c, thin), ...[-1, 1].map((s) => box(s * 0.18 * k, 0.47 * k, 3.36 * k, 3.47 * k, 0.09 * k, 0.05 * k, HOLE, thin)), box(0, 0.44 * k, 3.02 * k, 3.1 * k, 0.13 * k, 0.07 * k, HOLE, thin),
    // both hands hold a cup before the belly
    ...[-1, 1].flatMap((s) => [box(s * w * 0.98, 0.16 * k, 1.75 * k, 2.4 * k, 0.13 * k, 0.2 * k, dark, thin), box(s * w * 0.5, 0.5 * k, 1.7 * k, 1.9 * k, w * 0.5, 0.1 * k, dark, thin)]),
    round(0, 0.62 * k, 1.75 * k, 2.15 * k, 0.12 * k, 0.2 * k, 6, dark, thin), flat(oval(1.18, 1.34, w * 0.99, d * 1.07, w * 0.99, d * 1.07, 0, dark, thin)),
  ];
};
/** A grassy mound inside a kerb, with a stone doorway between two rows of figures. */
export function mound(): Block[] {
  const out: Block[] = [], R = 21;
  out.push(round(0, 0, DEEP, 3.6, R * 1.12, R * 0.8, 16, TURF, { rough: 0.02 }), round(0, 0, 3.6, 7.4, R * 0.8, R * 0.45, 16, TURFDARK, { rough: 0.02 }), round(0, 0, 7.4, 9.6, R * 0.45, R * 0.2, 14, TURF, { rough: 0.02 }));
  // a kerb of upright slabs, open in front
  out.push(...ring(40, (a, i) => { const front = Math.abs(a - Math.PI / 2) < 0.16; return front ? [] : [box(cos(a) * R * 1.02, sin(a) * R * 1.02, DEEP, 1.7 + 0.5 * sin(i * 2.7), 0.4, 1.2, ROCK[(i * 2) % 3], { turn: -a, rough: 0.06, taper: [0.8, 0.8] })]; }).flat());
  // the way in, lined with stone
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(box(s * 2, 18.6 + i * 1.9, DEEP, 4.4 - i * 0.85, 0.5, 0.98, ROCK[(i + (s > 0 ? 1 : 0)) % 3], { rough: 0.04 }));
  out.push(box(0, 18.3, DEEP, 4.2, 2.1, 1.2, ROCK[1]), box(0, 18.9, SCALE.door + 0.4, 4.9, 3.1, 1, ROCK[2], { rough: 0.04 }), box(0, 19.55, 0, SCALE.door + 0.2, SCALE.doorHalf, 0.12, HOLE, thin));
  // the lord of the mound on top, the others in two rows before the way in
  out.push(...put(figure(8, 1, 1.1), 0, 0, 0, 9.3));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) out.push(...put(figure([4.2, 3.7, 4, 3.4][i], i + (s > 0 ? 1 : 0), i === 1 ? 1.2 : 1), s * 6, 28 + i * 5, -s * Math.PI / 2));
  // one has fallen on its face
  out.push(box(12.5, 38, -1, 0.7, 0.75, 1.9, ROCK[0], { turn: 0.7, rough: 0.05 }));
  return out;
}

/* ---------- Clay fortress ---------- */

/** Walls of clay like rows of columns, worn by rain, around a court wide enough to land in. */
export function fortress(): Block[] {
  const out: Block[] = [], H = 31;
  const slump = (x: number, z: number, hx: number, hz: number, top: number, a = 0) => out.push(box(x, z, DEEP, top, hx + 3.4, hz + 3.4, CLAYDARK, { turn: a, rough: 0.05, taper: [(hx + 0.6) / (hx + 3.4), (hz + 0.6) / (hz + 3.4)] }));
  // heights along each side; 0 is a breach
  const SIDES = [[13, 14, 13.5, 0, 0, 0, 12, 8.4, 5], [5.4, 9, 11, 7.5, 4.4, 8.2, 12.6, 14, 13], [13, 14, 14.3, 13, 13.8, 10, 11.8, 13.4, 14], [14, 12.6, 9, 11.8, 13.6, 14, 13.2, 14.4, 12.8]];
  SIDES.forEach((tops, side) => {
    const a = (side * Math.PI) / 2, wall: Block[] = [];
    tops.forEach((top, i) => {
      if (!top) return;
      const x = -24 + i * 6;
      wall.push(box(x, H, DEEP, top - 0.8, 3.05, 1.9, CLAY[(i + side) % 3], { rough: 0.02, taper: [1, 0.8] }));
      for (const u of [-1.5, 1.5]) for (const s of [-1, 1]) wall.push(round(x + u, H + s * 1.7, DEEP, top - 0.4 + 0.7 * sin(i * 3 + u * 2 + side + s), 1.75, 1.15, 7, CLAY[(i + (u > 0 ? 1 : 0) + side) % 3], { rough: 0.03, lean: [0, -s * 0.5] }));
      if (top > 11.5) wall.push(box(x, H + 2.95, 6.4, 8.4, 0.24, 0.7, HOLE, thin)); // slits for archers
    });
    out.push(...put(wall, 0, 0, a));
    for (const s of side ? [0] : [-1, 1]) { const [x, z] = side === 1 ? [H, 0] : side === 2 ? [0, -H] : side === 3 ? [-H, 0] : [s * 18, H]; slump(x, z, side % 2 ? 1.8 : side ? 27 : 8.6, side % 2 ? 27 : 1.8, 2.6); }
  });
  // towers at the corners, one of them half fallen
  for (const [x, z, top] of [[-H, H, 20], [H, H, 9.5], [H, -H, 21], [-H, -H, 19]] as const) {
    slump(x, z, 4.6, 4.6, 3.4);
    out.push(round(x, z, DEEP, top, 6, 4.5, 11, CLAY[0], { rough: 0.03 }), ...ring(11, (a, i) => round(x + cos(a) * 5.1, z + sin(a) * 5.1, DEEP, top - 0.6 + sin(i * 4) * (top < 15 ? 2 : 0.5), 1.6, 1, 6, CLAY[i % 3], { rough: 0.03, lean: [-cos(a) * 1.3, -sin(a) * 1.3] })));
    if (top > 15) out.push(round(x, z, top - 0.2, top + 0.9, 5, 5.2, 11, CLAYDARK), ...ring(9, (a, i) => (i % 4 === 3 ? [] : [box(x + cos(a) * 4.5, z + sin(a) * 4.5, top + 0.8, top + 2.5, 0.5, 1.05, CLAY[i % 3], { turn: -a, taper: [0.8, 0.7], rough: 0.04 })])).flat());
  }
  // the gate, a pointed arch between two half towers
  out.push(...put(portal(6.4, 17, 2.6, 5.4, 9.6, 2.6, CLAY[2], { rough: 0.01 }), 0, H + 0.6), box(0, H + 0.6, 16.9, 18, 6.8, 3, CLAYDARK));
  for (const s of [-1, 1]) out.push(round(s * 7.6, H + 1.6, DEEP, 18.6, 3.6, 2.8, 9, CLAY[1], { rough: 0.03 }), ...[-4, 0, 4].slice(s > 0 ? 1 : 0).map((x) => box(x, H + 3, 18, 19.5, 0.9, 0.5, CLAY[0], { taper: [0.75, 1] })), ...niche(s * 4.6, H + 3.3, 10.6, 0.8, 2.4, 3.8, HOLE));
  // the keep at the back
  const K = { x: -10, z: -14, h: 24.6 };
  slump(K.x, K.z, 9, 8, 3.2);
  out.push(box(K.x, K.z, DEEP, K.h, 9, 8, CLAY[0], { taper: [0.86, 0.86], rough: 0.01 }));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) if (s < 0 || i < 2 || i > 3) out.push(round(K.x - 7.5 + i * 3, K.z + s * 7.9, DEEP, K.h + 0.6 * sin(i * 5 + s), 1.7, 1.25, 7, CLAY[(i + 1) % 3], { rough: 0.02, lean: [(7.5 - i * 3) * 0.17, -s * 1.5] }));
    for (let i = 0; i < 5; i++) out.push(round(K.x + s * 8.9, K.z - 6.2 + i * 3.1, DEEP, K.h - (s > 0 && i > 2 ? 4 : 0) + 0.6 * sin(i * 4), 1.7, 1.25, 7, CLAY[i % 3], { rough: 0.02, lean: [-s * 1.6, (6.2 - i * 3.1) * 0.17] }));
  }
  out.push(box(K.x, K.z + 7.7, DEEP, 13, 3, 1, CLAY[2], { taper: [1, 0.6] }), box(K.x, K.z + 8.5, 0, SCALE.door, SCALE.doorHalf, 0.35, WOOD, thin), ...[-1.4, 1.4].flatMap((x) => niche(K.x + x, K.z + 8.1, 6, 0.6, 1.4, 2.3, HOLE, 0.35)));
  // rooms without roofs along one side
  for (const [x, z, hx, hz, h] of [[24, -20, 0.6, 7, 4.6], [19, -13, 5, 0.6, 5.6], [19, -3, 5, 0.6, 3.6], [14, -8, 0.6, 1.6, 5], [24.5, -8, 0.6, 5, 5.8]] as const) out.push(box(x, z, DEEP, h, hx, hz, CLAY[1], { rough: 0.06, taper: [0.9, 0.9] }));
  // clay that has come down in the breach
  for (const [x, z, r, h] of [[38, -36, 4, 2.4], [35, 3, 4.6, 2.6], [40, 6, 3, 1.4], [27, -2, 3.2, 1.8]] as const) out.push(round(x, z, DEEP, h, r * 1.2, r * 0.4, 8, CLAYDARK, { rough: 0.1 }));
  return out;
}

/* ---------- City of blue domes ---------- */

/** A swelling dome on a drum, with raised ribs and a gilded point. */
const dome = (x: number, z: number, y: number, r: number, ribs: number, color = TEAL, pale = TEALPALE): Block[] => {
  const SHAPE: Point[] = [[0.93, 0], [1.05, 0.28], [1.03, 0.6], [0.86, 0.95], [0.58, 1.26], [0.27, 1.5], [0.03, 1.68]], out: Block[] = [], n = Math.max(12, ribs);
  for (let i = 1; i < SHAPE.length; i++) {
    const [a, u] = SHAPE[i - 1], [b, v] = SHAPE[i];
    out.push(round(x, z, y + u * r, y + v * r, a * r, b * r, n, color));
    if (ribs && i < 6) out.push(...ring(ribs, (t) => box(x + cos(t) * a * r, z + sin(t) * a * r, y + u * r, y + v * r, r * 0.045, r * 0.11, pale, { ...thin, turn: -t, taper: [1, b / a], lean: [cos(t) * (b - a) * r, sin(t) * (b - a) * r] })));
  }
  return [...out, round(x, z, y + 1.6 * r, y + 1.85 * r, r * 0.05, r * 0.05, 6, GOLD, thin), round(x, z, y + 1.8 * r, y + 1.98 * r, r * 0.04, r * 0.09, 6, GOLD, thin), round(x, z, y + 1.98 * r, y + 2.3 * r, r * 0.09, 0.02, 6, GOLD, thin)];
};
/** Rings of tiles around a round tower. */
const minaret = (x: number, z: number, tall: number, r: number, broken = false): Block[] => {
  const FULL = 56, at = (y: number) => r * (1 - 0.42 * (y / FULL)), out: Block[] = [round(x, z, DEEP, 4, r * 1.35, r * 1.3, 8, BRICKDARK), round(x, z, 4, tall, at(4), at(tall), 12, BRICK, broken ? { rough: 0.02 } : {})];
  for (let y = 8, i = 0; y < tall - 3; y += 6, i++) out.push(round(x, z, y, y + [2.2, 0.9, 1.5][i % 3], at(y) + 0.14, at(y + 2) + 0.14, 12, [BLUE, CREAM, TEAL][i % 3]));
  out.push(box(x, z + r * 1.26, 0, SCALE.door, SCALE.doorHalf, 0.2, WOOD, thin));
  if (broken) return [...out, ...ring(6, (a, i) => box(x + cos(a) * at(tall) * 0.72, z + sin(a) * at(tall) * 0.72, tall - 0.5, tall + [3.4, 2, 0.6, 1.2, 2.8, 4][i], 0.5, at(tall) * 0.42, i % 2 ? BRICK : BRICKDARK, { turn: -a, rough: 0.05, taper: [0.8, 0.7] }))];
  const q = at(tall);
  return [...out, round(x, z, tall - 1.6, tall, q, q * 1.6, 12, CREAM), round(x, z, tall, tall + 1.2, q * 1.65, q * 1.65, 12, BLUE), round(x, z, tall + 1.2, tall + 5, q * 0.5, q * 0.5, 8, HOLE), ...ring(8, (a) => box(x + cos(a) * q, z + sin(a) * q, tall + 1.2, tall + 5, 0.2, 0.2, CREAM, thin)), round(x, z, tall + 5, tall + 5.8, q * 1.2, q * 1.2, 12, BRICK), ...dome(x, z, tall + 5.8, q * 0.98, 0)];
};
/** A tall gate front in a frame of tiles. */
const gate = (W: number, top: number, w: number, spring: number, point: number, d: number, open: boolean): Block[] => {
  const out = open ? portal(W, top, w, spring, point, d, BRICK) : [box(0, 0, DEEP, top, W, d, BRICK), ...niche(0, d, 0, w, spring, point, BLUE, 0.2), ...niche(0, d + 0.1, 0, w * 0.86, spring * 0.98, point * 0.95, TEAL, 0.2)];
  const m = W * 0.06;
  for (const s of open ? [-1, 1] : [1]) {
    const f = s * d;
    for (const q of [-1, 1]) {
      out.push(box(q * (W - m * 1.6), f, 2, top - 1.5, m, 0.14, BLUE, thin), box(q * (w + m * 1.1), f, 2, point + m * 2, m * 0.5, 0.14, TEAL, thin));
      for (let y = 5, i = 0; y < top - 5; y += 4.4, i++) out.push(box(q * (W - m * 1.6), f + s * 0.1, y, y + 1.3, m * 0.55, 0.14, i % 2 ? CREAM : GOLD, thin));
      // panels between the frame and the arch
      const x = q * (W - m * 1.6 + w + m) / 2, hw = (W - w) / 2 - m * 2.2;
      if (hw > 0.5) for (let y = 4; y + 6 < point; y += 8) out.push(...niche(x, f, y, hw, 3.6, 5.6, y % 16 === 4 ? TEAL : BLUE), box(x, f + s * 0.1, y + 1, y + 3.4, hw * 0.35, 0.14, CREAM, { ...thin, taper: [0.2, 1] }));
    }
    out.push(box(0, f, top - 4.4, top - 1.4, W - m * 0.8, 0.16, BLUE, thin), box(0, f, point + m, point + m * 2, w + m * 1.6, 0.14, TEAL, thin));
    for (let i = -4; i <= 4; i++) out.push(box((i * (W - m * 2)) / 4.6, f + s * 0.12, top - 3.6, top - 2.2, W * 0.045, 0.16, i % 2 ? GOLD : CREAM, thin));
  }
  return out;
};
/** A great gate, a hall under a blue dome, and what is left of the town around them. */
export function domedCity(): Block[] {
  const out: Block[] = [];
  // the gate, wide enough to fly through, with one whole and one broken minaret
  out.push(...put(gate(17.5, 41, 9, 15, 29, 3.4, true), 0, 42));
  out.push(...[-15, -9, -3, 3].map((x, i) => box(x, 42, 40.8, 42.8 - (i === 3 ? 1 : 0), 1.7, 2.4, BRICKDARK, { taper: [0.8, 0.9], rough: 0.04 })));
  out.push(...minaret(-23.5, 42, 56, 4.3), ...minaret(23.5, 42, 27, 4.3, true));
  // terrace and steps before the great hall
  out.push(box(0, -30, DEEP, 1.4, 31, 27, BRICKDARK), box(0, -1.5, DEEP, 0.7, 12, 2.4, BRICK));
  // the great hall: a front with a blue niche, a square body, a drum and the dome
  out.push(...put(gate(12.5, 31, 6.4, 12, 22, 2.6, false), 0, -9, 0, 1.4), box(0, -6, 1.4, 1.4 + SCALE.door, SCALE.doorHalf, 0.3, WOOD, thin), ...niche(0, -6.15, 5.6, 1.1, 2.4, 3.8, HOLE, 0.2));
  out.push(box(0, -30, DEEP, 20, 18, 19, BRICK), box(0, -30, 20, 21.2, 18.6, 19.6, BLUE), box(0, -30, 21.2, 25, 14.5, 14.5, BRICKDARK, { taper: [0.88, 0.88] }));
  out.push(round(0, -30, 24, 34, 11.8, 11.8, 16, BRICK), round(0, -30, 25.6, 27, 12, 12, 16, TEAL), round(0, -30, 31.4, 33.2, 12.1, 12.1, 16, BLUE), round(0, -30, 33.2, 34.2, 12.8, 12.8, 16, CREAM));
  out.push(...ring(16, (a) => put(niche(0, 11.75, 27.6, 0.85, 1.8, 3, HOLE), 0, -30, a)).flat(), ...dome(0, -30, 34, 13, 24));
  for (const s of [-1, 1]) {
    for (const z of [-20, -30, -40]) out.push(...put(niche(0, 18, 3, 2.7, 8, 12.4, TEAL), 0, z, (s * Math.PI) / 2), ...put(niche(0, 18.1, 3, 1.3, 4, 6.4, HOLE), 0, z, (s * Math.PI) / 2));
    // smaller domes beside it
    const x = s * 25;
    out.push(box(x, -26, DEEP, 12, 7, 8, BRICK), box(x, -26, 12, 12.9, 7.3, 8.3, TEAL), round(x, -26, 12.9, 16.6, 5.4, 5.4, 12, BRICKDARK), round(x, -26, 15, 16, 5.6, 5.6, 12, BLUE), ...dome(x, -26, 16.6, 5.7, 12, s > 0 ? BLUE : TEAL, s > 0 ? '#4a86c8' : TEALPALE), ...niche(x, -17.9, 1.4, 3, 5.4, 8.6, BLUE), ...niche(x, -17.75, 1.4, 1.3, 2.2, 3.4, HOLE));
  }
  // arcades on both sides of the court, falling to ruin towards the gate
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -8 + i * 9.4, whole = s < 0 ? i < 4 : i < 2 || i === 3, x = s * 34;
    if (whole) out.push(...put(portal(4.7, 11, 2.9, 4.6, 8.2, 1.6, i % 2 ? BRICK : BRICKDARK), x, z, Math.PI / 2), box(x, z, 11, 11.9, 1.8, 4.7, BLUE), ...[-1, 1].map((q) => box(x + q * 1.62, z, 9, 10.2, 0.1, 4.3, TEAL, thin)));
    else for (const q of [-1, 1]) out.push(box(x, z + q * 3.8, DEEP, 3 + ((i * 5 + (q > 0 ? 3 : 0)) % 5), 1.6, 0.9, BRICK, { rough: 0.05, taper: [0.9, 0.8] }));
  }
  // a tomb whose dome has fallen in: a shell of ribs and tiles, open to the sky
  const T = { x: -57, z: 10, r: 9.5 };
  out.push(round(T.x, T.z, DEEP, 13, T.r * 1.08, T.r * 1.08, 8, BRICK), round(T.x, T.z, 11, 12.4, T.r * 1.1, T.r * 1.1, 8, BLUE), ...ring(8, (a) => put([...niche(0, T.r, 0, 2.4, 6, 9.4, TEAL, 0.2), ...niche(0, T.r + 0.12, 0, 1.2, 2.2, 3.4, HOLE, 0.2)], T.x, T.z, a)).flat());
  ([[1, 0, 1.03, 4.4], [1.03, 4.4, 0.86, 8.4], [0.86, 8.4, 0.55, 11.6]] as const).forEach(([a, u, b, v], j) => out.push(...ring(14, (t, i) => {
    if (i < [2, 5, 8][j] || (j === 2 && i === 13)) return [];
    const r = T.r * 0.92; return [box(T.x + cos(t) * a * r, T.z + sin(t) * a * r, 13 + u, 13 + v, 0.35, (a * r * Math.PI) / 14 + 0.05, i % 2 ? TEAL : TEALPALE, { turn: -t, taper: [1, b / a], lean: [cos(t) * (b - a) * r, sin(t) * (b - a) * r] })];
  }).flat()));
  // a lone leaning minaret, and what is left of clay houses with flat roofs
  out.push(...minaret(54, -34, 34, 3.4).map((b) => { const k = 0.07; return { ...b, x: b.x + Math.max(0, b.y) * k, lean: [(b.lean?.[0] ?? 0) + (b.top - Math.max(0, b.y)) * k, b.lean?.[1] ?? 0] as Point }; }));
  for (const [x, z, hx, hz, h, a] of [[55, 6, 5.5, 4.4, 6.4, 0.2], [66, 14, 4.6, 4, 5.8, 0.2], [52, 22, 5, 4, 9.6, -0.1], [-56, -22, 5.4, 4.6, 6.2, 0.1], [-66, -13, 4.4, 4, 5.8, -0.2], [-50, 36, 5, 4.2, 6, 0.3]] as const)
    out.push(...put([box(0, 0, DEEP, h, hx, hz, CLAY[1], { taper: [0.94, 0.94], rough: 0.01 }), box(0, 0, h, h + 0.7, hx * 0.98, hz * 0.98, CLAYDARK), box(0, hz * 0.98, 0, SCALE.door, SCALE.doorHalf, 0.16, WOOD, thin), ...[-1, 1].map((s) => box(s * hx * 0.6, hz * 0.97, 1.8, 3.4, 0.5, 0.18, HOLE, thin)), ...[-0.6, 0, 0.6].map((u) => box(u * hx, 0, h - 0.7, h - 0.4, 0.14, hz + 0.7, WOOD, thin))], x, z, a));
  for (const [x, z, hx, hz, h, a] of [[62, -8, 5, 0.7, 4, 0.2], [44, 32, 0.7, 5, 3.4, 0], [-68, 28, 6, 0.7, 4.6, 0.4], [-44, -44, 0.7, 6, 5, 0.1], [40, -50, 6, 0.7, 4.2, 0]] as const) out.push(box(x, z, DEEP, h, hx, hz, CLAY[0], { turn: a, rough: 0.06, taper: [0.9, 0.8] }));
  // tiles and bricks that have come down
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 6 + (i % 4) * 2.4; out.push(box(27 + cos(a) * r, 46 + sin(a) * r * 0.8, -1, 0.7 + (i % 3) * 0.5, 0.9 + (i % 2) * 0.6, 0.7, [BRICK, BRICKDARK, TEAL][i % 3], { turn: i, rough: 0.08 })); }
  return out;
}
