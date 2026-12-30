import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown } from './blocks';
import { TAU } from '../sim/math';
import { SCALE } from './scale';
import { put } from './steppeland';
import { BEAM, DARKWOOD, frame, OLD, pane, panel, PLANK, PLASTER, roof, SHINGLES, start, STONE, TILES, type Building, type Side } from './timber';

/*
 * The castle ruins, in the look of the villages (looks approved by the user): a half-ruined hill stronghold of the
 * Mountains on its rock, and a small one on an island in a lake, with what is left of their timber and roofs.
 */

const PALE = '#b3a596', MOSS = '#7f8f52', ROCK = ['#8f8a82', '#817c76'], SLIT = '#3b3f48', IVY = ['#5f7f3a', '#6c8c42', '#53712f'];
const STONES = [STONE, PALE, '#9e9184', OLD];
/** Height of the yard. */
const G = 1;
/** The tall tower: where it stands, the height of its stone and that of its cap. A raven perches on top. */
const TALL = { x: -17, z: -13, r: 5.2, h: 29, cap: 17 };
export const CASTLE_TOP = [TALL.x, TALL.h + TALL.cap + 6.2, TALL.z] as const;
const hash = (i: number) => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };

const slit = (x: number, z: number, y: number, side: Side) => panel(x, z, y, 2.1, 0.34, side, SLIT, 0.14);
/** A patch of ivy on a wall that looks along z (or x): ragged clumps, wide above and thin below. */
const ivy = (x: number, z: number, y: number, long: number, alongX: boolean): Block[] => Array.from({ length: 14 }, (_, k) => {
  const t = hash(k + x), u = (hash(k * 3 + z) - 0.5) * 4.6 * (1 - t * 0.7), foot = y - t * long, w = 0.55 + hash(k + 40) * 0.6;
  return box(x + (alongX ? u : 0), z + (alongX ? 0 : u), foot - 0.9, foot + 1.2 + hash(k + 9), alongX ? w : 0.22 + (k % 3) * 0.05, alongX ? 0.22 + (k % 3) * 0.05 : w, IVY[k % 3], { thin: true, rough: 0.25, taper: alongX ? [0.45, 1] : [1, 0.45] });
});

/** A curtain wall from one point to the next. Where it is whole it keeps its covered walk of timber; else it is broken. */
function curtain(x0: number, z0: number, x1: number, z1: number, tops: readonly (number | 'walk')[]): Block[] {
  const b: Block[] = [], L = Math.hypot(x1 - x0, z1 - z0), turn = -Math.atan2(z1 - z0, x1 - x0), w = L / tops.length, top = 8;
  // the side that looks into the yard
  const ux = (x1 - x0) / L, uz = (z1 - z0) / L, out = (x0 + x1) * -uz + (z0 + z1) * ux > 0 ? 1 : -1, nx = -uz * out, nz = ux * out;
  tops.forEach((h, i) => {
    const k = (i + 0.5) / tops.length, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, color = STONES[(i + Math.round(x0 + 40)) % 4];
    if (h !== 'walk') {
      b.push(box(x, z, -4, h, w / 2 + 0.05, 1.2, color, { turn, rough: 0.035, taper: [1, 0.86] }));
      if (h > 3) b.push(box(x + ux * w * 0.2, z + uz * w * 0.2, h - 0.3, h + 0.5 + hash(i + x) * 1.3, w * 0.2, 0.9, STONES[(i + 2) % 4], { turn, rough: 0.06 }));
      return;
    }
    b.push(box(x, z, -4, top, w / 2 + 0.05, 1.2, color, { turn }), box(x, z, top, top + 0.4, w / 2 + 0.05, 1.5, BEAM, { turn }));
    for (const s of [-0.5, 0.5]) for (const q of [-1, 1]) b.push(box(x + ux * s * w + nx * q * 1.2, z + uz * s * w + nz * q * 1.2, top, top + 2.7, 0.16, 0.16, BEAM, { turn, thin: true }));
    b.push(box(x - nx * 1.3, z - nz * 1.3, top + 0.4, top + 1.6, w / 2, 0.1, PLANK, { turn, thin: true }));
    b.push(box(x, z, top + 2.5, top + 4.8, w / 2 + 0.1, 2.1, SHINGLES[i % 2], { turn, taper: [1, 0.06] }));
  });
  return b;
}

/** A round tower. Whole, it carries a room of timber under a tall cap of tiles; broken, it ends in a jagged wall. */
function tower(x: number, z: number, r: number, h: number, cap: number): Block[] {
  const b: Block[] = [round(x, z, -5, 2.5, r * 1.18, r * 1.04, 10, OLD, { rough: 0.02 }), round(x, z, 2.5, h, r * 1.04, r * 0.95, 10, STONE, { bands: [STONE, '#9e9184', PALE] })];
  for (let y = 5; y < h - 3; y += SCALE.storey) b.push(slit(x, z + r * 0.93, y, 'front'));
  if (!cap) {
    b.push(...ring(10, (a, i) => box(x + cos(a) * r * 0.75, z + sin(a) * r * 0.75, h - 0.2, h + [3.4, 4.2, 2.8, 1, 0.3, 0.6, 0.2, 1.4, 1.8, 2.6][i], 0.5, r * 0.3, STONES[i % 4], { turn: -a, rough: 0.05 })));
    return b;
  }
  const R = r + 0.7;
  b.push(round(x, z, h - 0.6, h + 0.1, R + 0.25, R + 0.25, 8, BEAM), round(x, z, h + 0.1, h + 3.8, R, R, 8, PLASTER[1]), round(x, z, h + 1.1, h + 1.35, R + 0.07, R + 0.07, 8, BEAM, thin),
    ...ring(8, (a) => box(x + cos(a) * R, z + sin(a) * R, h, h + 3.8, 0.19, 0.19, BEAM, { turn: -a, thin: true })),
    ...ring(8, (a) => limb0(x + cos(a) * r * 0.9, z + sin(a) * r * 0.9, h - 3, h - 0.5, cos(a) * (R - r * 0.9), sin(a) * (R - r * 0.9))),
    ...ring(8, (a) => { const c = a + Math.PI / 8, q = R * cos(Math.PI / 8) + 0.02; return box(x + cos(c) * q, z + sin(c) * q, h + 1.7, h + 3, 0.12, 0.42, SLIT, { turn: -c, thin: true }); }),
    round(x, z, h + 3.5, h + 6, R + 1.2, R * 0.72, 8, TILES[1]), round(x, z, h + 6, h + 3.8 + cap, R * 0.72, 0.12, 8, TILES[0]),
    box(x, z, h + 3.6 + cap, h + 6.2 + cap, 0.08, 0.08, BEAM, thin));
  return b;
}
const limb0 = (x: number, z: number, y: number, top: number, dx: number, dz: number): Block => box(x, z, y, top, 0.17, 0.17, BEAM, { thin: true, lean: [dx, dz] });

/** The square keep: stone, above it a storey of timber that juts out, and a steep roof of which half has fallen in. */
function keep(x: number, z: number): Block[] {
  const b = start(1, 1, [0, 0]), K = 6.6, low = 19, W = K + 0.9, top = 24.4;
  b.blocks.push(box(x, z, -4, 3.5, K + 0.7, K + 0.7, OLD, { taper: [0.95, 0.95] }), box(x, z, 3.5, low, K, K, STONE, { bands: [STONE, '#9e9184', STONE, PALE] }), box(x, z, 12, 12.5, K + 0.18, K + 0.18, OLD));
  // beam ends and braces that carry the timber storey
  for (const u of [-5.4, -2.7, 0, 2.7, 5.4]) for (const s of [-1, 1]) b.blocks.push(limb0(x + u, z + s * K, low - 2.2, low - 0.2, 0, s * 0.8), limb0(x + s * K, z + u, low - 2.2, low - 0.2, s * 0.8, 0));
  b.blocks.push(box(x, z, low - 0.3, low + 0.3, W + 0.15, W + 0.15, BEAM), box(x, z, low + 0.3, top, W, W, PLASTER[0]));
  for (const s of [-1, 1]) {
    frame(b, z + s * W, s > 0 ? 'front' : 'back', [x - 7.3, x - 3.8, x, x + 3.8, x + 7.3], low + 0.3, top);
    frame(b, x + s * W, s > 0 ? 'right' : 'left', [z - 7.3, z - 2.5, z + 2.5, z + 7.3], low + 0.3, top);
    for (const u of [-2, 2]) { pane(b, x + u, z + s * W, low + 1.7, s > 0 ? 'front' : 'back', 0.6); pane(b, x + s * W, z + u * 2.2, low + 1.7, s > 0 ? 'right' : 'left', 0.55); }
    for (const u of [-3, 3]) for (const y of [7, 14.5]) b.blocks.push(slit(x + u, z + s * K, y, s > 0 ? 'front' : 'back'), slit(x + s * K, z + u, y, s > 0 ? 'right' : 'left'));
  }
  const ridge = roof(b, x - 3, z, top, 5, W, SHINGLES[0], PLASTER[0], 'x', 1.3);
  // bare rafters where the rest of the roof was
  for (const u of [3.4, 5.6, 7.6]) for (const s of [-1, 1]) if (u < 6 || s < 0) b.blocks.push(box(x + u, z + s * W, top, ridge - (u - 3.4) * 0.5, 0.18, 0.18, BEAM, { thin: true, lean: [0, -s * W * (1 - (u - 3.4) * 0.05)] }));
  b.blocks.push(box(x + 4.6, z, ridge - 0.3, ridge + 0.05, 2.8, 0.18, BEAM, thin), box(x + 6.6, z + 2.6, top, top + 0.3, 1.6, 4.6, SHINGLES[1], { thin: true, turn: 0.2, lean: [0.5, 0] }));
  // the chimney still stands
  b.blocks.push(box(x - 5.5, z - 4.5, top, ridge + 1.4, 0.75, 0.75, OLD, { rough: 0.02 }), box(x - 5.5, z - 4.5, ridge + 1.4, ridge + 1.8, 0.95, 0.95, STONE));
  // door on the first floor, with a stair of stone up to it
  b.blocks.push(panel(x, z + K, 5, SCALE.door + 0.35, SCALE.doorHalf + 0.3, 'front', OLD, 0.22), panel(x, z + K, 5, SCALE.door, SCALE.doorHalf, 'front', DARKWOOD, 0.32));
  b.blocks.push(box(x, z + K + 1.3, -1, 5, 1.7, 1.3, PALE), ...Array.from({ length: 8 }, (_, i) => box(x + 2.1 + i * 0.8, z + K + 1.3, -1, 4.6 - i * 0.48, 0.42, 1.15, STONES[i % 3])));
  return [...b.blocks, ...b.windows];
}

/** The gatehouse, still whole: two piers of stone, a room of plaster and beams over the way, and a roof of tiles. */
function gatehouse(z: number): Block[] {
  const b = start(1, 1, [0, 0]), low = 8.4, top = 13, hz = 3.6, hx = 7.8;
  for (const s of [-1, 1]) {
    b.blocks.push(box(s * 5.2, z, -5, low, 2.4, 3.2, STONE, { bands: [STONE, '#9e9184', PALE], taper: [0.94, 0.94] }), box(s * 5.2, z + 3.3, -5, 5.5, 1, 0.8, OLD, { taper: [1, 0.3], lean: [0, -0.4] }), slit(s * 5.2, z + 3.12, 3.6, 'front'));
    b.blocks.push(box(s * 2.45, z + 0.2, 4.6, low, 0.35, 2.8, OLD, { taper: [5, 1], lean: [-s * 1.3, 0] }));
  }
  b.blocks.push(box(0, z, 7.2, low, 3, 3, STONE), box(0, z, low, low + 0.5, hx + 0.1, hz + 0.1, BEAM), box(0, z, low + 0.5, top, hx, hz, PLASTER[0]));
  for (const s of [-1, 1]) {
    frame(b, z + s * hz, s > 0 ? 'front' : 'back', [-7.6, -4.6, -1.7, 1.7, 4.6, 7.6], low + 0.5, top);
    frame(b, s * hx, s > 0 ? 'right' : 'left', [z - 3.4, z, z + 3.4], low + 0.5, top);
    for (const x of [-3.1, 0, 3.1]) pane(b, x, z + s * hz, low + 1.8, s > 0 ? 'front' : 'back', 0.55);
  }
  // its right end has fallen in: bare rafters there
  const ridge = roof(b, -2.6, z, top, 5.2, hz, TILES[0], PLASTER[0], 'x', 1.35);
  for (const u of [4, 5.8, 7.6]) for (const s of [-1, 1]) if (u < 7 || s < 0) b.blocks.push(box(u, z + s * hz, top, ridge - (u - 4) * 0.45, 0.17, 0.17, BEAM, { thin: true, lean: [0, -s * hz * (1 - (u - 4) * 0.08)] }));
  b.blocks.push(box(4.6, z, ridge - 0.3, ridge, 2, 0.17, BEAM, thin));
  // what is left of the portcullis
  for (const x of [-1.7, -0.6, 0.5, 1.6]) b.blocks.push(box(x, z + 1.6, 4.8 + Math.abs(x) * 0.3, 7.3, 0.12, 0.12, '#4a403c', thin));
  return [...b.blocks, ...b.windows];
}

/** The hall: stone below, the upper storey of timber half gone, and only rafters above. */
function hall(x: number, z: number): Block[] {
  const b: Building = start(1, 1, [0, 0]), hx = 4, hz = 7, floor = 5.6, eaves = 10, ridge = eaves + hx * 1.35;
  b.blocks.push(box(x, z, -3, floor, hx, hz, STONE, { rough: 0.015 }), box(x, z, floor, floor + 0.35, hx + 0.3, hz + 0.3, BEAM));
  b.blocks.push(box(x, z - 3.2, floor + 0.35, eaves, hx + 0.15, hz - 3, PLASTER[2]));
  for (const s of [-1, 1]) frame(b, x + s * (hx + 0.15), s > 0 ? 'right' : 'left', [z - 7.1, z - 3.2, z + 0.7], floor + 0.35, eaves);
  frame(b, z - 7.2, 'back', [x - 4, x, x + 4], floor + 0.35, eaves);
  // the frame of the front end stands bare
  for (const u of [-4, -1.4, 1.4, 4]) for (const v of [3.6, 7]) if (Math.abs(u) === 4 || v === 7) b.blocks.push(box(x + u, z + v, floor, eaves - (u > 2 && v > 5 ? 2 : 0), 0.18, 0.18, BEAM, thin));
  b.blocks.push(box(x - hx, z + 3.8, eaves - 0.3, eaves, 0.18, 3.3, BEAM, thin), box(x, z + 7, eaves - 0.3, eaves, 4, 0.18, BEAM, thin), limb0(x - 3.8, z + 7, floor + 0.4, eaves - 0.3, 2.4, 0), limb0(x + 3.8, z + 7, floor + 0.4, floor + 3, -2.4, 0));
  for (const v of [-7, -3.5, 0, 3.5, 7]) for (const s of [-1, 1]) if (v < 5 || s < 0) b.blocks.push(box(x + s * hx, z + v, eaves, ridge, 0.17, 0.17, BEAM, { thin: true, lean: [-s * hx, 0] }));
  b.blocks.push(box(x, z - 1.7, ridge - 0.3, ridge + 0.05, 0.18, 5.5, BEAM, thin), box(x - 2.2, z - 4.6, eaves - 0.1, ridge - 1.2, 1.9, 2.6, SHINGLES[1], { taper: [0.06, 1], lean: [1.1, 0], rough: 0.03 }));
  for (const v of [-4, -1]) pane(b, x + hx + 0.15, z + v, floor + 1.6, 'right', 0.55);
  b.blocks.push(panel(x + hx, z + 3.4, G, SCALE.door + 0.35, SCALE.doorHalf + 0.3, 'right', OLD, 0.18), panel(x + hx, z + 3.4, G, SCALE.door, SCALE.doorHalf, 'right', '#3f3835', 0.26));
  for (const v of [-4, 0]) b.blocks.push(slit(x + hx, z + v, 2.6, 'right'));
  return [...b.blocks, ...b.windows];
}

export function castleRuin(): Block[] {
  const b: Block[] = [
    round(0, 0, -30, -2.5, 47, 37, 12, ROCK[0], { rough: 0.05 }), round(0, 0, -2.6, 0.6, 37, 31, 12, ROCK[1], { rough: 0.05 }), round(0, 0, 0.5, G, 28.5, 28, 12, '#8a9060'),
    ...gatehouse(21),
    // the steps up to the gate
    ...Array.from({ length: 4 }, (_, i) => box(0, 24.6 + i * 1.6, DEEP, G + 0.05 - i * 0.5, 2.7, 0.82, i % 2 ? OLD : STONE)),
    ...curtain(-8, 21, -19, 15, ['walk', 'walk']), ...curtain(8, 21, 20, 13, ['walk', 3.2, 5.6]),
    ...curtain(-22, 12, -22, -9, ['walk', 'walk', 'walk', 6.4]), ...curtain(22, 10, 21, -10, [5, 2.2, 'walk', 'walk']),
    ...curtain(-14, -18, 0, -21, [6.5, 4, 2.6]), ...curtain(6, -20, 19, -14, [3, 5.5, 8]),
    // the tall tower, the landmark from afar; by the gate one tower with its cap and one broken
    ...tower(TALL.x, TALL.z, TALL.r, TALL.h, TALL.cap), ...tower(21, 13.5, 3.6, 12.5, 9), ...tower(-21, 14, 3.8, 13, 0),
    ...keep(7, -10), ...hall(-12.5, 1.5),
    // ivy, and a small tree that took root in the broken tower
    ...ivy(3, -3.35, 16, 9, true), ...ivy(-18.5, -8.1, 17, 14, true), ...ivy(23.3, 4, 6, 4, false), ...ivy(-23.4, -5, 7, 5, false), ...ivy(-5.5, 24.25, 8, 6, true),
    round(-21, 14, 12, 15, 0.3, 0.18, 5, BEAM, thin), round(-21, 14, 14.4, 16.6, 1.9, 1.5, 6, IVY[1], { thin: true, rough: 0.16 }), round(-21, 14, 16.6, 18, 1.5, 0.3, 6, IVY[1], { thin: true, rough: 0.16 }),
  ];
  // fallen stones and beams in the yard and below the walls
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 5 + 26 * hash(i + 9), r = 0.5 + hash(i + 77), x = cos(a) * q, z = sin(a) * q; if (Math.abs(x) > 4 || z < 14) b.push(box(x, z, -3, q > 27 ? r * 0.3 : G + r * 0.9, r, r * 0.7, STONES[i % 4], { turn: i, rough: 0.08 })); }
  b.push(...put([box(0, 0, G, G + 0.4, 2.6, 0.2, BEAM, thin), box(0.6, 1.1, G, G + 0.4, 2, 0.18, BEAM, { ...thin, turn: 0.5 })], -2, 4, 0.7));
  return b;
}

/* ---------- Island ruin ---------- */

const rowboat = (x: number, z: number, turn: number) => [box(x, z, -0.4, 0.75, 2.3, 0.75, '#75523f', { turn, taper: [1.25, 1.35] }), box(x, z, 0.75, 0.8, 2.6, 0.82, '#5a4338', { turn, thin: true })];
/** How high its yard lies above the water. */
const y = 6;

/** A steep round roof of which only part is left: rafters all around, shingles on some sides. */
function brokenCap(x: number, z: number, foot: number, R: number, tall: number): Block[] {
  const n = 10, half = R * Math.sin(Math.PI / n);
  return [
    round(x, z, foot - 0.3, foot + 0.3, R - 0.1, R - 0.1, n, BEAM, thin),
    ...ring(n, (a) => box(x + cos(a) * R, z + sin(a) * R, foot, foot + tall, 0.18, 0.18, BEAM, { thin: true, lean: [-cos(a) * R, -sin(a) * R] })),
    // the shingles that still hang on: toward the back and one side
    ...[[5, 1], [6, 1], [7, 1], [8, 0.8], [9, 0.55], [4, 0.6]].map(([i, part]) => { const a = ((i + 0.5) / n) * TAU, q = R * cos(Math.PI / n) + 0.1; return box(x + cos(a) * q, z + sin(a) * q, foot - 0.2, foot + tall * part, 0.16, half + 0.1, SHINGLES[i % 2], { turn: -a, taper: [1, 1 - part * 0.93], lean: [-cos(a) * q * part, -sin(a) * q * part] }); }),
    box(x, z, foot + tall - 0.6, foot + tall + 1.6, 0.14, 0.14, BEAM, thin),
  ];
}

/** A house whose roof is gone: stone below, timber and plaster above at one end, bare rafters. */
function shell(x: number, z: number): Block[] {
  const b = start(1, 1, [0, 0]), hx = 5, hz = 3.4, floor = y + 3.6, eaves = floor + 3.6, ridge = eaves + hz * 1.3;
  b.blocks.push(box(x, z, y - 1, floor, hx, hz, STONE, { rough: 0.015 }), box(x, z, floor, floor + 0.3, hx + 0.25, hz + 0.25, BEAM), box(x - 2.6, z, floor + 0.3, eaves, 2.5, hz + 0.1, PLASTER[1]));
  for (const s of [-1, 1]) frame(b, z + s * (hz + 0.1), s > 0 ? 'front' : 'back', [x - 5, x - 2.6, x - 0.2], floor + 0.3, eaves);
  for (const u of [2.4, 5]) for (const s of [-1, 1]) b.blocks.push(box(x + u, z + s * hz, floor, eaves - (u > 3 && s > 0 ? 1.6 : 0), 0.16, 0.16, BEAM, thin));
  b.blocks.push(box(x + 2.5, z - hz, eaves - 0.25, eaves, 2.7, 0.16, BEAM, thin));
  for (const u of [-5, -2.5, 0, 2.5, 5]) for (const s of [-1, 1]) if (u < 4 && (u < 1 || s < 0)) b.blocks.push(box(x + u, z + s * hz, eaves, ridge, 0.15, 0.15, BEAM, { thin: true, lean: [0, -s * hz] }));
  b.blocks.push(box(x - 1.2, z, ridge - 0.25, ridge + 0.05, 3.9, 0.15, BEAM, thin), box(x - 5.4, z - 1, floor, ridge + 0.8, 0.65, 0.65, OLD, { rough: 0.03 }));
  b.blocks.push(panel(x - 1.5, z + hz, y + 0.3, 3.3, 1, 'front', OLD, 0.14), panel(x - 1.5, z + hz, y + 0.3, 3, 0.8, 'front', DARKWOOD, 0.22), slit(x + 2.4, z + hz, y + 1, 'front'));
  b.blocks.push(panel(x - 2.6, z + hz + 0.1, floor + 1, 1.5, 0.55, 'front', '#3b3f48', 0.14));
  return b.blocks;
}

/** A small castle on a rock in a lake. Its foot is the water. */
export function islandRuin(): { blocks: Block[]; crowns: Crown[] } {
  const wall = [0, 6, 4.4, 2.6, 5.5, 8.5, 9.5, 7.5, 9, 10, 7, 3.2, 1.6], tones = STONES;
  const birch = (x: number, z: number, k: number) => ({ trunk: limb([[x, y - 0.5, z, 0.24 * k], [x + 0.2, y + 5 * k, z, 0.16 * k], [x, y + 8 * k, z, 0.05]], 5, '#e9e4d8'), crown: [{ x: x + 0.2, y: y + 5.6 * k, z, wide: 1.45 * k, tall: 2.6 * k, color: '#8fb03e' }, { x: x - 0.1, y: y + 7.4 * k, z: z + 0.2, wide: k, tall: 1.8 * k, color: '#a3bf4c' }] });
  const trees = [birch(-13, 6, 0.8), birch(10, -4, 0.9)];
  return {
    crowns: trees.flatMap((t) => t.crown),
    blocks: [
      ...trees.flatMap((t) => t.trunk),
      round(0, 0, DEEP * 1.6, y - 2.4, 25, 20.5, 11, '#8d827c', { rough: 0.09 }), round(-1, -1, y - 2.8, y, 20, 17.5, 11, '#988d85', { rough: 0.05 }), round(-1, -1, y - 0.2, y + 0.4, 17.4, 16, 11, MOSS, { rough: 0.05 }),
      ...[[23, 9, 6, 3], [-19, 17, 7, 4.5], [-25, -5, 5, 2.4], [12, -22, 6, 5], [30, -4, 3.4, 1.5]].map(([x, z, r, h]) => round(x, z, DEEP * 1.6, h, r, r * 0.3, 7, '#857a75', { rough: 0.13 })),
      // the keep, with what is left of its roof
      round(-6, -5, y - 1, y + 2, 7.6, 7, 10, OLD, { rough: 0.02 }), round(-6, -5, y + 2, y + 19, 6.6, 6.2, 10, STONE, { bands: [STONE, '#9e9184', PALE] }),
      round(-6, -5, y + 18.6, y + 19.4, 7, 7, 10, BEAM), ...brokenCap(-6, -5, y + 19.4, 7.4, 11),
      ...[[-0.5, 5], [1.2, 10], [2.2, 13], [1.9, 4.5], [1.6, 14]].map(([a, h]) => { const x = -6 + cos(a) * 6.45, z = -5 + sin(a) * 6.45; return box(x, z, y + h, y + h + 2.2, 0.25, 0.4, '#3b3f48', { turn: -a, thin: true }); }),
      panel(-6, -5 + 6.9, y + 0.4, 3.3, 1.05, 'front', OLD, 0.3), panel(-6, -5 + 6.9, y + 0.4, 3, 0.8, 'front', DARKWOOD, 0.4),
      // the wall around the yard, broken, with its gate toward the landing place
      ...wall.flatMap((h, i) => { const a = 0.785 + (i / 13) * TAU, x = -1 + cos(a) * 15.2, z = -1 + sin(a) * 15.2; return h ? [box(x, z, y - 3, y + h * 0.9, 1.1, 3.9, tones[i % 4], { turn: -a, rough: 0.05 })] : []; }),
      ...[-1, 1].map((s) => box(9.5 + s * 2.9, 9.8 - s * 2.9, y - 2, y + 8.4, 1.5, 1.5, STONE, { turn: 0.785, rough: 0.03 })), box(9.5, 9.8, y + 6.4, y + 8.6, 5.6, 1.4, OLD, { turn: 0.785 }),
      box(9.5, 9.8, y + 8.5, y + 11.2, 5.9, 2, SHINGLES[0], { turn: 0.785, taper: [1, 0.05] }),
      ...shell(5.5, -5),
      // steps down to the water
      ...Array.from({ length: 7 }, (_, i) => box(12 + i * 1.35, 12.3 + i * 1.35, DEEP, y - i * 0.95, 0.95, 2.4, i % 2 ? OLD : STONE, { turn: -0.785 })), ...rowboat(25.5, 20.5, -0.5),
      ...ivy(-6, 1.7, y + 13, 10, true), ...ivy(-12.7, -5, y + 16, 9, false),
      ...[2, 5, 9].map((i) => { const a = 0.785 + (i / 13) * TAU; return box(-1 + cos(a) * 15.2, -1 + sin(a) * 15.2, y + wall[i] * 0.9 - 0.4, y + wall[i] * 0.9 + 0.5, 1.4, 2.6, MOSS, { turn: -a, rough: 0.08 }); }),
    ],
  };
}
