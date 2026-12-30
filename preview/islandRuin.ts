import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown } from '../src/data/blocks';
import { ivy, slit } from '../src/data/castle';
import { BEAM, DARKWOOD, frame, OLD, panel, PLASTER, SHINGLES, start, STONE } from '../src/data/timber';
import { TAU } from '../src/sim/math';

/* Draft of the island ruin in village stone, with a broken cap of shingles on its keep and a roofless house of timber. */

const PALE = '#b3a596', MOSS = '#7f8f52';
const rowboat = (x: number, z: number, turn: number) => [box(x, z, -0.4, 0.75, 2.3, 0.75, '#75523f', { turn, taper: [1.25, 1.35] }), box(x, z, 0.75, 0.8, 2.6, 0.82, '#5a4338', { turn, thin: true })];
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

export function islandRuin(): { blocks: Block[]; crowns: Crown[] } {
  const wall = [0, 6, 4.4, 2.6, 5.5, 8.5, 9.5, 7.5, 9, 10, 7, 3.2, 1.6], tones = [STONE, PALE, '#9e9184', OLD];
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
