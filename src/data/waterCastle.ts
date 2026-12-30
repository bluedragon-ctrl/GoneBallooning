import { box, cos, DEEP, ring, round, sin, thin, type Block } from './blocks';
import type { Light } from './landmarks';
import { BEAM, DARKWOOD, frame, lit, OLD, pane, panel, PLASTER, roof, SHINGLES, start, STONE, TILES, type Building } from './timber';
import { TAU } from '../sim/math';

/*
 * The lake palace: a water castle in the look of the villages (look approved by the user), with stone below, storeys of
 * timber above, steep roofs, a gatehouse and a roofed way to a tower in the water. Its foot is the water, y = 0.
 */

const LIT = '#ffc766', PALE = '#b3a596', GOLD = '#d8ac4c', BANDS = [STONE, '#9e9184', PALE];
const rowboat = (x: number, z: number, turn: number, color: string) => [box(x, z, -0.4, 0.75, 2.3, 0.75, color, { turn, taper: [1.25, 1.35] }), box(x, z, 0.75, 0.8, 2.6, 0.82, '#5a4338', { turn, thin: true })];

/** A round tower with a room of timber under a tall pointed cap. Its windows go to b.windows. */
function turret(b: Building, x: number, z: number, from: number, h: number, r: number, cap: number, cover: readonly string[]): void {
  const R = r + 0.6, window = (a: number, at: number, y: number, half: number, tall: number) => {
    const p = (q: number) => [x + cos(a) * q, z + sin(a) * q] as const;
    b.blocks.push(box(...p(at), y - 0.2, y + tall + 0.2, 0.12, half + 0.18, BEAM, { turn: -a, thin: true }));
    b.windows.push(box(...p(at + 0.1), y, y + tall, 0.12, half, '#4a5666', { turn: -a, thin: true }));
  };
  b.blocks.push(round(x, z, from, h, r, r * 0.93, 10, STONE, { bands: BANDS }), round(x, z, h - 0.5, h + 0.1, R + 0.25, R + 0.25, 8, BEAM), round(x, z, h + 0.1, h + 3.8, R, R, 8, PLASTER[0]),
    round(x, z, h + 1.1, h + 1.3, R + 0.07, R + 0.07, 8, BEAM, thin), ...ring(8, (a) => box(x + cos(a) * R, z + sin(a) * R, h, h + 3.8, 0.18, 0.18, BEAM, { turn: -a, thin: true })),
    round(x, z, h + 3.5, h + 5.8, R + 1.1, R * 0.7, 8, cover[1]), round(x, z, h + 5.8, h + 3.8 + cap, R * 0.7, 0.12, 8, cover[0]),
    box(x, z, h + 3.6 + cap, h + 6 + cap, 0.08, 0.08, BEAM, thin), box(x, z, h + 5.4 + cap, h + 5.9 + cap, 0.3, 0.3, GOLD, thin));
  for (let i = 0; i < 8; i++) window((i + 0.5) * (TAU / 8), R * cos(Math.PI / 8), h + 1.7, 0.4, 1.3);
  for (let y = Math.max(5, from + 4), i = 0; y < h - 4; y += 4.5, i++) for (const k of [0, 1, 2]) window(0.5 + i * 0.5 + k * 2.09, r * (1 - 0.07 * ((y - from) / (h - from))) * 0.96, y, 0.45, 1.7);
}

/** A wing of the castle: walls of stone, storeys of timber that jut out, a steep roof with its ridge along x or z. */
function wing(b: Building, x: number, z: number, hx: number, hz: number, stone: number, storeys: number, cover: string, along: 'x' | 'z', wall = PLASTER[1]): void {
  const top = stone + storeys * 4.2, W = hx + 0.5, D = hz + 0.5;
  b.blocks.push(box(x, z, -2, stone, hx, hz, STONE, { bands: BANDS }));
  for (let k = 0; k < storeys; k++) {
    const y = stone + k * 4.2;
    b.blocks.push(box(x, z, y, y + 0.35, W + 0.15, D + 0.15, BEAM), box(x, z, y + 0.35, y + 4.2, W, D, wall));
    for (const s of [-1, 1]) {
      const nx = Math.max(2, Math.round(hx / 1.7)), nz = Math.max(2, Math.round(hz / 1.7));
      frame(b, z + s * D, s > 0 ? 'front' : 'back', Array.from({ length: nx + 1 }, (_, i) => x - W + 0.15 + (i * (2 * W - 0.3)) / nx), y + 0.35, y + 4.2, k === 0);
      frame(b, x + s * W, s > 0 ? 'right' : 'left', Array.from({ length: nz + 1 }, (_, i) => z - D + 0.15 + (i * (2 * D - 0.3)) / nz), y + 0.35, y + 4.2, k === 0);
      for (let i = 0; i < nx; i++) pane(b, x - W + ((i + 0.5) * 2 * W) / nx, z + s * D, y + 1.6, s > 0 ? 'front' : 'back', 0.55);
      for (let i = 0; i < nz; i++) pane(b, x + s * W, z - D + ((i + 0.5) * 2 * D) / nz, y + 1.6, s > 0 ? 'right' : 'left', 0.55);
    }
  }
  roof(b, x, z, top, W, D, cover, wall, along, 1.3);
}

export function waterCastle(): { blocks: Block[]; glow: Block[]; lights: Light[] } {
  const b = start(1, 1, [0, 0]);
  b.blocks.push(round(0, 0, DEEP * 1.6, 1.2, 33, 28.5, 13, '#a9a49b', { rough: 0.08 }), round(0, 0, 1, 1.9, 28.4, 27.4, 13, '#86a052', { rough: 0.03 }), ...[[31, 12, 5, 2], [-30, 14, 6, 3], [-24, -25, 6, 4]].map(([x, z, r, h]) => round(x, z, DEEP * 1.6, h, r, r * 0.5, 7, '#9b958c', { rough: 0.13 })));
  // the outer wall, open at the front for the gatehouse
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, r = 23, half = r * Math.sin(Math.PI / 18) + 0.15, x = cos(a) * r * cos(Math.PI / 18), z = sin(a) * r * cos(Math.PI / 18);
    if (z > 18 && Math.abs(x) < 9) continue;
    b.blocks.push(box(x, z, -2, 7, 1.1, half, i % 2 ? STONE : PALE, { turn: -a }), box(x, z, 7, 7.4, 1.4, half, BEAM, { turn: -a }), box(x, z, 8.8, 11, 1.9, half + 0.1, SHINGLES[i % 2], { turn: -a, taper: [0.06, 1] }),
      box(cos(a) * r, sin(a) * r, 7.4, 8.9, 0.16, 0.16, BEAM, { turn: -a, thin: true }));
  }
  // the gatehouse
  b.blocks.push(...[-1, 1].map((s) => box(s * 4.6, 21.5, -2, 8, 2.2, 3, STONE, { bands: BANDS })), box(0, 21.5, 6.4, 8, 2.4, 2.8, STONE), ...[-1, 1].map((s) => box(s * 1.9, 21.7, 4, 6.5, 0.35, 2.6, OLD, { taper: [4.4, 1], lean: [-s * 1.1, 0] })));
  wing(b, 0, 21.5, 6.6, 2.9, 8, 1, TILES[0], 'x', PLASTER[0]);
  // the great hall and the two wings behind it
  wing(b, 0, 2, 11, 5.6, 12, 2, TILES[0], 'x', PLASTER[0]);
  wing(b, -11.5, -8, 4.4, 6, 10, 2, SHINGLES[0], 'z');
  wing(b, 11.5, -6, 4, 6.4, 9, 1, TILES[1], 'z', PLASTER[2]);
  // the great tower, and the others around
  turret(b, 0, -8, 1, 40, 5.2, 20, TILES);
  turret(b, 16, 11, -2, 20, 3.6, 11, SHINGLES);
  turret(b, -17, 9, -2, 25, 3.9, 13, TILES);
  turret(b, -9, -18, -2, 29, 3.6, 12, SHINGLES);
  turret(b, 15, -15, -2, 17, 3.8, 10, TILES);
  turret(b, -11, 3.5, 12, 27, 2.2, 9, SHINGLES);
  // the tower in the water and the roofed way to it, on arches of stone
  turret(b, 47, 4, DEEP * 1.6, 17, 4, 12, TILES);
  for (let i = 0; i < 3; i++) {
    const x = 24.5 + i * 7.6;
    b.blocks.push(box(x, 4, 7.4, 8.4, 3.85, 1.9, STONE), ...[-1, 1].flatMap((s) => [box(x, 4 + s * 1.75, 9.4, 9.65, 3.85, 0.14, BEAM, thin), box(x - 3.6, 4 + s * 1.75, 8.4, 11.4, 0.17, 0.17, BEAM, thin), box(x, 4 + s * 1.75, 8.4, 11.4, 0.17, 0.17, BEAM, thin)]), box(x, 4, 11.2, 13.8, 3.9, 2.6, SHINGLES[i % 2], { taper: [1, 0.05] }));
    if (i) b.blocks.push(box(x - 3.8, 4, DEEP * 1.6, 4.4, 0.8, 1.7, OLD), box(x - 3.8, 4, 4.4, 7.4, 0.8, 1.7, OLD, { taper: [3.4, 1] }));
  }
  // gate, stairs to the water, boats and a few pines
  b.blocks.push(panel(0, 19, 1.9, 4.2, 1.6, 'front', BEAM, 0.14), panel(0, 19, 1.9, 3.9, 1.35, 'front', DARKWOOD, 0.22));
  for (let i = 0; i < 6; i++) b.blocks.push(box(0, 25.4 + i * 1.3, DEEP, 1.9 - i * 0.36, 3.6, 0.75, i % 2 ? STONE : OLD));
  b.blocks.push(...rowboat(8, 34, 0.3, '#75523f'), ...rowboat(-7.5, 36, -0.5, '#8a3f3a'), ...[[26, 0.8], [26, 2.0], [26, 2.4], [26, 3.7], [26, 5.5]].map(([r, a]) => round(cos(a) * r, sin(a) * r, 1.4, 8 + sin(a * 9), 1.1, 0.1, 7, '#4f7440')));
  const lights = [{ x: 0, y: 10, z: 0, r: 34 }, { x: 0, y: 36, z: -6, r: 22 }, { x: 47, y: 10, z: 4, r: 13 }];
  return { blocks: [...b.blocks, ...b.windows], glow: b.windows.map((w) => lit(w, LIT)), lights };
}
