import { box, cos, DEEP, ring, round, sin, thin, type Block, type Knot, type Log } from '../src/data/blocks';
import type { Structure } from '../src/data/countryside';
import { BEAM, OLD, panel, PLANK, PLASTER, SHINGLES, STONE, WOOD } from '../src/data/timber';

/*
 * Drafts of a wooden bridge in place of the viaduct. Both reach the banks as the stone bridge does: 80 m long, stretched
 * to fit the river, with the road 6.5 m above the water at its ends.
 */

const { SQRT1_2 } = Math, GREY = '#7a6654';
const road = (x: number) => 8.4 - 1.9 * (x / 40) ** 2;
const beam = (a: readonly number[], b: readonly number[], half: number, color: string): Log => ({ sides: 4, color, path: [a, b].map(([x, y, z], i): Knot => [x + i * 0.01, y, z, half / SQRT1_2]) });
const along = (z: number, up: number, half: number, color: string): Log => ({ sides: 4, color, path: Array.from({ length: 11 }, (_, i): Knot => { const x = -40 + i * 8; return [x, road(x) + up, z, half / SQRT1_2]; }) });
/** Piles in rows of three, the outer ones leaning, with crossed braces. */
function piles(at: readonly number[], blocks: Block[], logs: Log[]): void {
  for (const x of at) {
    const top = road(x) - 1;
    blocks.push(box(x, 0, DEEP, top, 0.42, 0.42, BEAM), ...[-1, 1].map((s) => box(x, s * 4.2, DEEP, top, 0.42, 0.42, BEAM, { lean: [0, -s * 1.7] })), box(x, 0, top - 0.1, top + 0.45, 0.5, 3.6, WOOD));
    for (const s of [-1, 1]) logs.push(beam([x + s * 0.5, 0.9, -s * 3.2], [x + s * 0.5, top - 0.3, s * 2.6], 0.17, WOOD));
    logs.push(beam([x, 1, -3.6], [x, 1, 3.6], 0.22, WOOD));
  }
}
function deck(half: number, blocks: Block[], logs: Log[]): void {
  for (let x = -40; x < 40; x += 4) { const y = Math.min(road(x), road(x + 4)); blocks.push(box(x + 2, 0, y - 0.55, y - 0.02, 2, half, GREY, { hidden: true })); }
  for (let i = 0; i < 40; i++) blocks.push(box(-39 + i * 2, 0, road(-39 + i * 2) - 0.32, road(-39 + i * 2) + (i % 3) * 0.03, 0.94, half + (i % 2) * 0.12, ['#8f7053', '#84694f', '#987a5c'][i % 3], thin));
  for (const z of [-1, 0, 1]) logs.push(along(z * half * 0.78, -0.55, 0.26, BEAM));
}

/** An open bridge of piles and planks, with braced railings; a drawbridge gate at one end. */
export function trestle(): Structure {
  const blocks: Block[] = [], logs: Log[] = [], half = 2.9;
  piles([-36, -28, -20, -12, -4, 4, 12, 20, 28, 36], blocks, logs); deck(half, blocks, logs);
  for (const s of [-1, 1]) {
    logs.push(along(s * half, 1.3, 0.13, BEAM));
    for (let x = -40; x <= 40; x += 4) blocks.push(box(x, s * half, road(x) - 0.4, road(x) + 1.4, 0.15, 0.15, BEAM, thin));
    for (let x = -40; x < 40; x += 4) logs.push(beam([x, road(x) + (x % 8 ? 0.1 : 1.2), s * half], [x + 4, road(x + 4) + (x % 8 ? 1.2 : 0.1), s * half], 0.08, WOOD));
    for (let i = 0; i < 20; i++) { const x = -38 + i * 4, y = Math.min(road(x - 2), road(x + 2)); if (x < 40) blocks.push(box(x, s * half, y, y + 1.2, 2, 0.16, BEAM, { hidden: true })); }
  }
  return { blocks: [...blocks, ...lift(-20)], logs: [...logs, ...lifting(-20)] };
}
/** The gate of a drawbridge: two posts, a crossbeam, and two long arms with ropes. */
const lift = (x: number): Block[] => { const y = road(x); return [...[-1, 1].map((s) => box(x, s * 3.5, DEEP, y + 8, 0.42, 0.42, BEAM)), box(x, 0, y + 7.2, y + 8, 0.45, 4.3, BEAM), box(x - 7.4, 0, y + 6.2, y + 7.4, 0.7, 2.6, STONE, { rough: 0.05 })]; };
const lifting = (x: number): Log[] => { const y = road(x); return [-1, 1].flatMap((s) => [beam([x - 8, y + 7, s * 2.3], [x + 8.6, y + 9.6, s * 2.3], 0.24, WOOD), beam([x + 8.4, y + 9.5, s * 2.3], [x + 8.4, road(x + 8.4) + 0.2, s * 2.6], 0.05, '#6f665c'), beam([x, y + 4.4, s * 3.5], [x, y + 7.4, s * 1.4], 0.16, WOOD)]); };

/** A roofed bridge, dry in any weather, that passes a stone tower in the middle of the river. */
export function covered(): Structure {
  const blocks: Block[] = [], logs: Log[] = [], half = 2.7, eaves = 3.7;
  piles([-36, -28, -20, -12, -4, 4, 12, 20, 28, 36], blocks, logs); deck(half, blocks, logs);
  for (const s of [-1, 1]) {
    logs.push(along(s * half, 1.25, 0.14, BEAM), along(s * half, eaves, 0.2, BEAM));
    for (let x = -40; x <= 40; x += 4) blocks.push(box(x, s * half, road(x) - 0.4, road(x) + eaves, 0.18, 0.18, BEAM, thin));
    for (let x = -40; x < 40; x += 4) {
      const y = Math.min(road(x), road(x + 4));
      blocks.push(box(x + 2, s * (half - 0.02), y - 0.4, y + 1.2, 2, 0.09, x % 8 ? PLANK : '#84694f'));
      for (const q of [0, 4]) logs.push(beam([x + q, road(x + q) + 2.5, s * half], [x + (q ? 2.9 : 1.1), road(x + 2) + eaves, s * half], 0.1, WOOD));
    }
  }
  // the roof in lengths of 8 m that follow the hump
  for (let i = 0; i < 10; i++) { const x = -36 + i * 8, y = road(x) + eaves - 0.25; blocks.push(box(x, 0, y, y + 3.6, 4.12 + (i % 2) * 0.12, half + 1, SHINGLES[i % 2], { taper: [1, 0.05] })); }
  for (const s of [-1, 1]) blocks.push(box(s * 40.25, 0, road(40) + eaves - 0.2, road(40) + eaves + 2.9, 0.08, half + 0.5, PLASTER[1], { thin: true, taper: [1, 0.05] }));
  // the tower stands beside it, with a door to the bridge
  const z = -8.6, r = 4.6;
  blocks.push(round(0, z, DEEP, 3, r + 0.7, r + 0.4, 8, OLD, { rough: 0.03 }), round(0, z, 3, 21, r, r * 0.93, 8, STONE, { bands: [STONE, '#9e9184', '#b0a294'] }), round(0, z, 21, 21.6, r + 0.35, r + 0.35, 8, BEAM), round(0, z, 21.6, 24.2, r + 0.1, r + 0.1, 8, PLANK), round(0, z, 24, 25.6, r + 1, r * 0.8, 8, SHINGLES[0]), round(0, z, 25.6, 33, r * 0.8, 0.12, 8, SHINGLES[1]), box(0, z, 32.8, 34.4, 0.06, 0.06, BEAM, thin));
  blocks.push(...ring(8, (a) => box(cos(a + 0.39) * (r + 0.05), z + sin(a + 0.39) * (r + 0.05), 21.6, 24.2, 0.17, 0.17, BEAM, thin)));
  for (const y of [8, 14]) for (const [u, v, side] of [[0, 1, 'front'], [0, -1, 'back'], [1, 0, 'right'], [-1, 0, 'left']] as const) if (y > 8 || v < 1) blocks.push(panel(u * r * 0.9, z + v * r * 0.9, y, 2, 0.26, side, '#3b3f48', 0.2));
  blocks.push(box(0, -3.6, road(0) - 0.5, road(0), 1.3, 1.1, PLANK));
  return { blocks, logs };
}
