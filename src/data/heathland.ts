import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Extra } from './blocks';
import type { Light, Smoke } from './landmarks';
import { dragon } from './pinewood';
import { SCALE } from './scale';

/** Landmarks of the Heath that are made of many pieces. */
interface Place { blocks: Block[]; glow: Block[]; lights: Light[]; smoke: Smoke[] }

const GRANITE = ['#9a948f', '#8a8480', '#a7a099'], LICHEN = '#b3ad84', TURF = '#8b9a4c', TURFDARK = '#76863f', GRASS = '#a3a052', OAK = '#6a4a38', OAKDARK = '#4d3528', PLANK = '#8a6248', GOLD = '#e0ac48', RED = '#b5473a', LAMP = '#ffcf73', PEAT = ['#4a372e', '#574136', '#3f2f28'], FIELD = '#968b80';

/** A grassy burial mound. */
const barrow = (x: number, z: number, r: number, top: number, color = GRASS): Block[] => [
  round(x, z, DEEP, top * 0.45, r * 1.25, r * 0.9, 12, color, { rough: 0.03 }), round(x, z, top * 0.45, top * 0.82, r * 0.9, r * 0.62, 12, color, { rough: 0.02 }), round(x, z, top * 0.82, top, r * 0.62, r * 0.2, 12, TURF, { rough: 0.02 }),
];
/** A standing stone, its broad side facing along `a`. */
const menhir = (x: number, z: number, tall: number, a: number, i: number, wide = 0.75): Block[] => {
  const color = GRANITE[i % 3], more: Extra = { turn: -a, rough: 0.05 }, lx = sin(i * 2.3) * 0.22, lz = cos(i * 1.7) * 0.22, b = tall * (0.66 + (i % 3) * 0.06), k = 0.78;
  return [box(x, z, DEEP, 0, 0.5, wide, color, more), box(x, z, 0, b, 0.5, wide, color, { ...more, taper: [k, k], lean: [lx, lz] }), box(x + lx, z + lz, b, tall, 0.5 * k, wide * k, color, { ...more, taper: [0.55, 0.42], lean: [sin(a) * wide * 0.25, -cos(a) * wide * 0.25] })];
};

/* ---------- Rune stone ---------- */

/** A picture stone with a rounded head: a ship under sail inside a band of runes, the same on both sides. */
export function runeStone(): Place {
  const blocks: Block[] = [], glow: Block[] = [], FOOT = 1.2, D = 0.55, SLATE = '#8d8b8d', paint = '#e2593a';
  blocks.push(...barrow(0, 0, 6.4, FOOT));
  const slab = (y: number, top: number, w: number, u: number, more: Extra = {}) => blocks.push(box(0, 0, y, top, w, D, SLATE, { taper: [u / w, 1], ...more }));
  slab(DEEP, FOOT + 5.4, 2.15, 1.8);
  slab(FOOT + 5.4, FOOT + 6.5, 1.8, 2.5);
  slab(FOOT + 6.5, FOOT + 7.7, 2.5, 2.35);
  slab(FOOT + 7.7, FOOT + 8.6, 2.35, 1.6);
  slab(FOOT + 8.6, FOOT + 9, 1.6, 0.7);
  for (const s of [-1, 1]) {
    const line = (x0: number, y0: number, x1: number, y1: number, w = 0.09, color = paint) => {
      const flat = Math.abs(y1 - y0) < Math.abs(x1 - x0) * 0.5;
      glow.push(flat ? box((x0 + x1) / 2, s * D, FOOT + Math.min(y0, y1) - w, FOOT + Math.max(y0, y1) + w, Math.abs(x1 - x0) / 2, 0.05, color, thin) : box(x0, s * D, FOOT + y0, FOOT + y1, w, 0.05, color, { thin: true, lean: [x1 - x0, 0] }));
    };
    // the band: up both sides and over the head
    for (const q of [-1, 1]) for (const [a, b] of [[1.75, 1.5], [1.25, 1.02]]) { line(q * a, 0.5, q * b, 5.6, 0.06); line(q * b, 5.6, q * (b + 0.45), 6.7, 0.06); line(q * (b + 0.45), 6.7, q * (b + 0.3), 7.5, 0.06); }
    line(-1.8, 7.55, 1.8, 7.55, 0.06); line(-1.3, 8.15, 1.3, 8.15, 0.06); line(-1.75, 0.5, 1.75, 0.5, 0.06);
    // runes: a stave each, with one or two twigs
    for (const q of [-1, 1]) for (let i = 0; i < 8; i++) {
      const y = 0.75 + i * 0.6, x = q * (1.5 - i * 0.03);
      line(x, y, x, y + 0.42, 0.035);
      if (i % 3 !== 1) line(x, y + 0.25, x + 0.15, y + 0.42, 0.03);
      if (i % 2) line(x, y + 0.2, x - 0.15, y + 0.02 + 0.16 * (i % 4 === 1 ? 1 : 0) + 0.2, 0.03);
    }
    for (let i = 0; i < 6; i++) { const x = -1.15 + i * 0.46; line(x, 7.65, x, 8.05, 0.035); line(x, 7.85, x + 0.14, 8.02, 0.03); }
    // the ship, its sail and the sun above it
    line(-0.6, 1.7, 0.6, 1.7, 0.16); line(-0.6, 1.6, -0.95, 2.6, 0.08); line(0.6, 1.6, 0.95, 2.6, 0.08); line(0, 1.8, 0, 4.2, 0.05);
    for (const y of [2.6, 3.1, 3.6]) line(-0.62, y, 0.62, y, 0.16);
    glow.push(box(0, s * D, FOOT + 5, FOOT + 5.35, 0.18, 0.05, paint, { thin: true, taper: [2, 1] }), box(0, s * D, FOOT + 5.35, FOOT + 5.7, 0.36, 0.05, paint, { thin: true, taper: [0.5, 1] }));
  }
  // smaller stones around it, one of them fallen
  ring(7, (a, i) => { if (i !== 5) blocks.push(...menhir(cos(a + 0.5) * 9.4, sin(a + 0.5) * 9.4, [2.6, 3.2, 2.2, 2.9, 2.4, 0, 3][i], a + 0.5, i, 0.65)); });
  blocks.push(box(-1.5, -9.2, -1.5, 0.75, 1.9, 0.75, GRANITE[1], { turn: 0.5, rough: 0.05, taper: [0.9, 0.8] }));
  return { blocks, glow, lights: [{ x: 0, y: 5.5, z: 0, r: 7 }], smoke: [] };
}

/* ---------- Ship graves ---------- */

/** Half the width of a ship at t, from -1 (stern) to 1 (prow). */
const beam = (t: number) => Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.3), 0.8);

/** A longship along z, prow towards +z, with its keel at y. */
function longship(y: number, half: number, wide: number): Block[] {
  const out: Block[] = [], n = 14, STRAKES = [['#5d4030', 0.35, 0.68], ['#6f4d39', 0.68, 0.88], ['#5d4030', 0.88, 1]] as const, H = 2.5;
  const at = (t: number) => ({ z: t * half, w: beam(t) * wide, up: Math.abs(t) ** 3 * 0.8 });
  for (let i = 0; i < n; i++) {
    const a = at(-0.97 + (i / n) * 1.94), b = at(-0.97 + ((i + 1) / n) * 1.94), z = (a.z + b.z) / 2, w = (a.w + b.w) / 2, up = (a.up + b.up) / 2, long = Math.hypot(b.z - a.z, b.w - a.w) / 2 + 0.12, slope = Math.atan2(b.w - a.w, b.z - a.z);
    for (const s of [-1, 1]) {
      STRAKES.forEach(([color, from, to], j) => out.push(box(s * w * from, z, j ? y + up + (j * H) / 3 : y - 1.2, y + up + ((j + 1) * H) / 3 + 0.06, 0.13, long, color, { turn: s * slope, lean: [s * w * (to - from), 0] })));
      out.push(box(s * w, z, y + up + H, y + up + H + 0.18, 0.2, long, PLANK, { ...thin, turn: s * slope }));
      // round shields along the rail
      if (i > 1 && i < n - 2) {
        const color = [RED, GOLD, '#3f3a3c'][(i + (s > 0 ? 1 : 0)) % 3], x = s * (w + 0.22), sy = y + up + H - 0.55;
        out.push(box(x, z, sy - 0.62, sy, 0.07, 0.38, color, { ...thin, taper: [1, 1.9] }), box(x, z, sy, sy + 0.62, 0.07, 0.72, color, { ...thin, taper: [1, 0.53] }), box(x + s * 0.06, z, sy - 0.15, sy + 0.15, 0.08, 0.16, '#cfc7ba', thin));
      }
    }
    out.push(box(0, z, y + up - 0.1, y + up + 1.15, w * 0.72, Math.abs(b.z - a.z) / 2 + 0.05, '#7c5a43', { taper: [1.1, 1] }));
    if (i % 2 && i > 1 && i < n - 1) out.push(box(0, z, y + up + 1.7, y + up + 1.95, w * 0.86, 0.22, PLANK, thin)); // benches
  }
  // stem and stern rise in a curve, one to a dragon's head, the other to a curled tail
  for (const s of [-1, 1]) out.push(...limb([[0, y - 0.3, s * half * 0.9, 0.5], [0, y + 2.2, s * half * 1.0, 0.46], [0, y + 4.6, s * half * 1.07, 0.38], [0, y + 6.6, s * half * 1.06, 0.32]], 6, OAK));
  const p = half * 1.06, h = y + 6.4;
  out.push(
    box(0, p + 0.1, h - 0.1, h + 1, 0.36, 0.5, OAK, { ...thin, taper: [0.8, 0.8] }), box(0, p + 0.95, h - 0.3, h + 0.05, 0.2, 0.55, OAK, { ...thin, lean: [0, 0.1] }), box(0, p + 0.95, h + 0.35, h + 0.85, 0.27, 0.8, OAK, { ...thin, taper: [0.7, 0.75], lean: [0, -0.15] }), box(0, p + 1.55, h + 0.8, h + 1.1, 0.16, 0.14, OAK, thin), box(0, p + 1.45, h + 0.16, h + 0.36, 0.2, 0.16, '#e9dfc9', thin), box(0, p + 1.2, h + 0.04, h + 0.2, 0.08, 0.2, RED, thin),
    ...[-1, 1].map((s) => box(s * 0.3, p + 0.35, h + 0.6, h + 0.85, 0.08, 0.14, GOLD, thin)), ...[0, 1, 2, 3].map((i) => box(0, p - 0.25 - i * 0.06, h + 0.9 - i * 1.15, h + 1.8 - i * 1.15, 0.09, 0.34, GOLD, { ...thin, taper: [0.5, 0.25], lean: [0, -0.5] })),
    box(0, -p + 0.4, h, h + 0.55, 0.28, 0.75, OAK, thin), box(0, -p + 0.95, h - 0.75, h + 0.1, 0.24, 0.24, OAK, thin), box(0, -p + 0.6, h - 0.95, h - 0.65, 0.22, 0.5, OAK, thin),
  );
  // the mast still stands, with its yard and what is left of the sail
  const top = y + 17.5;
  out.push(
    ...limb([[0, y, 0.5, 0.36], [0.25, top, 0.2, 0.2]], 6, OAKDARK, thin), box(0.2, 0.3, top - 2.6, top - 2.25, 5, 0.17, OAKDARK, { ...thin, turn: 0.3 }),
    ...[-4, -2.7, -1.2, 1.1, 3.1, 4.3].map((u, i) => box(0.2 + u * cos(0.3), 0.3 - u * sin(0.3), top - 2.6 - [4.6, 6.4, 3.2, 2, 5.2, 3][i], top - 2.5, 0.35, 0.06, i % 2 ? RED : '#e6d9bd', { ...thin, turn: 0.3, taper: [2, 1] })),
  );
  return out;
}

/** Outline of a ship in standing stones, along z. The tallest stand at prow and stern. */
function stoneShip(x: number, z: number, half: number, wide: number, n: number, tall: number, turn = 0): Block[] {
  const out: Block[] = [], c = cos(turn), s = sin(turn);
  const put = (u: number, v: number, h: number, a: number, i: number, w: number) => out.push(...menhir(x + u * c + v * s, z - u * s + v * c, h, a - turn, i, w));
  for (const e of [-1, 1]) put(0, e * half, tall * 2.1, Math.PI / 2, 4 + e, 1.05);
  for (let i = 1; i < n; i++) {
    const t = -1 + (i / n) * 2, w = beam(t) * wide, dw = beam(t + 0.02) * wide - beam(t - 0.02) * wide;
    for (const e of [-1, 1]) put(e * w, t * half, tall * (0.8 + Math.abs(t) ** 3 * 0.6 + sin(i * 4 + e) * 0.07), Math.atan2(-dw, e * 0.04 * half), i * 2 + (e > 0 ? 1 : 0), 0.8);
  }
  return out;
}

/** A king's ship in an opened mound, inside a ship of standing stones, with smaller ships and mounds beside it. */
export function shipGraves(): Place {
  const blocks: Block[] = [], K = 12.5;
  blocks.push(...longship(-0.7, K, 2.9), ...stoneShip(0, 0, 30, 13.5, 13, 2.7));
  // what is left of the mound lies on both sides, and still covers the stern
  const rim = (k: number) => ({ x: 4.6 + 3.9 * sin(0.45 + k * 1.75), z: -13 + k * 21, wide: 3.7, top: 3.4 }), n = 10;
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const p = rim(i / n), q = rim((i + 1) / n), { wide: w, top } = rim((i + 0.5) / n), long = Math.hypot(q.x - p.x, q.z - p.z) / 2 + 0.16;
      const layer = (y: number, to: number, from: number, upper: number, color: string) => blocks.push(box((s * (p.x + q.x)) / 2, (p.z + q.z) / 2, y, to, w * from, long, color, { turn: s * Math.atan2(q.x - p.x, q.z - p.z), taper: [upper / from, 1] }));
      layer(DEEP, -1, 1.25, 1.25, GRASS); layer(-1, top * 0.5, 1.25, 0.84, GRASS); layer(top * 0.5, top * 0.86, 0.84, 0.48, '#9ca050'); layer(top * 0.86, top, 0.48, 0.16, TURF);
    }
    const end = rim(1);
    blocks.push(...barrow(s * end.x, end.z, end.wide * 1.02, end.top + 0.1));
  }
  blocks.push(...barrow(0, -15.5, 7, 4.8));
  blocks.push(...stoneShip(25, -10.5, 11.5, 4.3, 7, 1.9, 0.14), ...stoneShip(-25, 13, 12.5, 4.6, 7, 2, -0.1));
  for (const [x, z, r, top] of [[-24, -14, 7, 4], [25.5, 14, 7.6, 4.4], [-13, -33, 4.6, 2.7], [14, 33.5, 5, 2.9], [16, -30, 3.8, 2.2], [-33.5, -1, 3.8, 2.2], [35.5, 1, 3.5, 2]] as const) blocks.push(...barrow(x, z, r, top));
  for (const [x, z, i, h] of [[-24, -14, 1, 6.6], [25.5, 14, 2, 7.1]] as const) blocks.push(...menhir(x, z, h, 0.7, i, 0.7));
  // on clear nights a faint light stands over the graves
  return { blocks, glow: [], lights: [{ x: 0, y: 3, z: 0, r: 10 }, { x: -24, y: 4.5, z: -14, r: 5 }, { x: 25.5, y: 5, z: 14, r: 5 }], smoke: [] };
}

/* ---------- Longhouse ---------- */

/** Where its ponies stand. */
export const PADDOCK = { x: 21, z: -4, r: 6.4 };

/** A hall like a ship turned over: bowed walls, a turf roof that rises to its ends, dragons on the gables. Its front looks along z. */
export function longhouse(): Place {
  const blocks: Block[] = [], glow: Block[] = [], L = 17, n = 14, E = SCALE.eaves, wallAt = (t: number) => 5.6 - 1.5 * t * t, ridgeAt = (t: number) => 12.4 + 2.3 * t * t;
  for (let i = 0; i < n; i++) {
    const t = -1 + ((i + 0.5) / n) * 2, z = t * L, w = wallAt(t), r = ridgeAt(t), hz = L / n + 0.03, end = Math.abs(t) > 0.9;
    const slope = Math.atan2(wallAt(t + 0.05) - wallAt(t - 0.05), 0.1 * L);
    blocks.push(
      box(0, z, DEEP, 0.9, w + 0.45, hz, FIELD, { rough: 0.02 }), box(0, z, 0.9, E + 0.2, w, hz, OAK),
      box(0, z, E - 0.9, r, w + 1.7, hz + (end ? 0.5 : 0), i % 3 === 1 ? '#82923f' : i % 3 ? TURF : TURFDARK, { taper: [0.05, 1] }), box(0, z, r - 0.55, r + 0.12, 0.42, hz + (end ? 0.5 : 0), PLANK),
    );
    for (const s of [-1, 1]) {
      blocks.push(box(s * (w + 0.06), z, 0.9, E, 0.1, hz, i % 2 ? '#775340' : OAK, { ...thin, turn: s * slope }));
      blocks.push(box(s * (w + 2), z, DEEP, E - 0.4, 0.19, 0.19, OAKDARK, { ...thin, lean: [-s * 1.3 * ((E - 0.4 - DEEP) / (E - 0.4)), 0] })); // slanting posts hold the walls
    }
  }
  // the gables, with crossed boards and dragons
  for (const s of [-1, 1]) {
    const z = s * L, w = wallAt(1), r = ridgeAt(1), f = z + s * 0.12, up = z + s * 0.62;
    blocks.push(
      box(0, f, 0.9, E, w, 0.14, PLANK, thin), box(0, up, E - 0.3, r - 0.7, w + 0.85, 0.14, PLANK, { ...thin, taper: [0.03, 1] }), ...[-3, -1.5, 0, 1.5, 3].map((x) => box(x, up + s * 0.12, E, r - 1 - Math.abs(x) * 1.75, 0.1, 0.08, OAKDARK, thin)),
      ...[-1, 1].map((q) => box(q * (w + 1.75), z + s * 0.8, E - 1.2, r + 1.7, 0.3, 0.16, RED, { ...thin, lean: [-q * (w + 1.75) * ((r + 2.9 - E) / (r + 0.9 - E)), 0] })),
      ...dragon(z + s * 0.6, r + 0.2, s, 1.25),
      ...[-2.7, -1.35, 1.35, 2.7].map((x) => box(x, f + s * 0.12, 0.9, E, 0.13, 0.08, OAKDARK, thin)), box(0, up + s * 0.16, E - 0.35, E + 0.1, w + 0.9, 0.1, GOLD, thin),
    );
    // shields under the ridge
    [[-1.7, 6.7], [0, 6.7], [1.7, 6.7], [0, 9]].forEach(([x, y], i) => blocks.push(
      box(x, up + s * 0.16, y - 0.62, y, 0.38, 0.08, [GOLD, RED, GOLD, '#3f3a3c'][i], { ...thin, taper: [1.9, 1] }), box(x, up + s * 0.16, y, y + 0.62, 0.72, 0.08, [GOLD, RED, GOLD, '#3f3a3c'][i], { ...thin, taper: [0.53, 1] }), box(x, up + s * 0.22, y - 0.16, y + 0.16, 0.16, 0.08, '#cfc7ba', thin)));
  }
  const F = L + 0.3;
  blocks.push(
    box(0, F, 0.4, 0.95 + SCALE.door + 0.35, SCALE.doorHalf + 0.38, 0.1, GOLD, thin), box(0, F + 0.08, 0.6, 0.95 + SCALE.door, SCALE.doorHalf, 0.1, RED, thin), box(0, F + 0.9, DEEP, 0.55, 1.7, 0.8, FIELD, { rough: 0.02 }), box(0, F + 2, DEEP, 0.25, 1.4, 0.5, FIELD, { rough: 0.02 }),
  );
  for (const s of [-1, 1]) {
    blocks.push(box(s * 2.05, F, 1.9, 3.7, 0.46, 0.08, OAKDARK, thin));
    glow.push(box(s * 2.05, F + 0.06, 2.05, 3.55, 0.32, 0.08, LAMP, thin));
    for (const z of [-9.5, -3.2, 3.2, 9.5]) {
      const w = wallAt(z / L) + 0.2;
      blocks.push(box(s * w, z, 2.3, 4.1, 0.08, 0.62, OAKDARK, thin));
      glow.push(box(s * (w + 0.06), z, 2.45, 3.95, 0.08, 0.46, LAMP, thin));
    }
    // banners at the door
    blocks.push(box(s * 5.2, F + 4, -2, 9.5, 0.12, 0.12, OAKDARK, thin), box(s * 5.2 + 0.75, F + 4, 5.6, 9.2, 0.7, 0.05, RED, { ...thin, bands: [RED, GOLD, RED] }));
  }
  // smoke leaves by two openings under small roofs of their own
  for (const z of [-6, 6]) blocks.push(box(0, z, 12, 13.8, 0.75, 1.1, OAKDARK), box(0, z, 13.7, 14.9, 1.35, 1.6, PLANK, { taper: [0.08, 1] }));
  // the fire outside, with benches of split logs
  const C = { x: -13.5, z: 14 };
  blocks.push(...ring(9, (a) => round(C.x + cos(a) * 1.5, C.z + sin(a) * 1.5, -1.5, 0.45, 0.42, 0.28, 5, FIELD, { rough: 0.1 })), ...ring(5, (a) => box(C.x + cos(a) * 0.8, C.z + sin(a) * 0.8, 0, 1.2, 0.13, 0.13, OAKDARK, { ...thin, lean: [-cos(a) * 0.7, -sin(a) * 0.7] })));
  for (const a of [0.5, 2.1, 3.7]) blocks.push(box(C.x + cos(a) * 4, C.z + sin(a) * 4, -1.5, 0.75, 0.4, 1.9, PLANK, { turn: -a }));
  glow.push(round(C.x, C.z, 0.1, 1.7, 0.6, 0.05, 6, '#ff9a3c', thin));
  // a small store under turf, and firewood
  blocks.push(box(-15, -7, DEEP, 3.6, 2.7, 3.3, PLANK), box(-15, -7, 3.1, 7.3, 3.7, 4, TURF, { taper: [0.04, 1] }), box(-15, -3.65, 0, SCALE.door, SCALE.doorHalf, 0.1, OAKDARK, thin));
  for (let j = 0; j < 4; j++) blocks.push(box(-15 + j * 0.05, -13, j * 0.55 - (j ? 0 : 2), j * 0.55 + 0.5, 2.6, 0.7, j % 2 ? '#c79c6c' : '#a87a55', thin));
  // the paddock
  const R = PADDOCK.r + 1.6, posts = 16;
  ring(posts, (a, i) => {
    blocks.push(box(PADDOCK.x + cos(a) * R, PADDOCK.z + sin(a) * R, -2.5, 1.9, 0.14, 0.14, OAKDARK, thin));
    const m = a + Math.PI / posts, q = R * cos(Math.PI / posts);
    if (i !== 5) for (const y of [0.7, 1.35]) blocks.push(box(PADDOCK.x + cos(m) * q, PADDOCK.z + sin(m) * q, y, y + 0.2, 0.08, R * sin(Math.PI / posts), PLANK, { ...thin, turn: -m }));
  });
  return { blocks, glow, lights: [{ x: C.x, y: 1.2, z: C.z, r: 9 }, { x: 0, y: 3, z: F, r: 8 }], smoke: [-6, 6].map((z) => ({ x: 0, y: 14.9, z, color: '#eceef2' })) };
}

/* ---------- Peat cutter's hut ---------- */

/** Thick walls of field stone under turf, ricks of dry peat, and turfs set up to dry beside the cut. */
export function peatCutter(): Place {
  const blocks: Block[] = [], glow: Block[] = [], hx = 5.4, hz = 3.7, E = 4.4;
  for (let j = 0; j < 4; j++) blocks.push(box(0, 0, j ? j * 1.1 : DEEP, (j + 1) * 1.1, hx + 0.3 - j * 0.1, hz + 0.3 - j * 0.1, j % 2 ? '#a0958a' : FIELD, { rough: 0.025 }));
  for (const s of [-1, 1]) {
    // gable ends of stone stand a little above the turf
    blocks.push(box(s * (hx - 0.1), 0, E - 0.1, E + 4.6, 0.55, hz + 0.75, s > 0 ? FIELD : '#a0958a', { taper: [1, 0.12] }));
    blocks.push(box(0, s * (hz + 0.75), E - 0.75, E + 3.9, hx - 0.5, 0.45, s > 0 ? TURF : TURFDARK, { lean: [0, -s * (hz + 0.75)] }));
  }
  blocks.push(box(0, 0, E - 0.2, E + 3.8, hx - 0.5, hz + 0.6, TURFDARK, { taper: [1, 0.04] }), box(0, 0, E + 3.6, E + 4.3, hx - 0.5, 0.5, GRASS));
  // ropes with stones hold the turf down
  for (const x of [-3, 0, 3]) for (const s of [-1, 1]) blocks.push(box(x, s * (hz + 1.2), E - 0.6, E + 4.35, 0.07, 0.1, '#d8c59a', { ...thin, lean: [0, -s * (hz + 1.2)] }), round(x, s * (hz + 1.3), E - 1.3, E - 0.55, 0.24, 0.3, 6, '#b3a99e', thin));
  blocks.push(box(-hx + 0.3, 0, E, E + 6.4, 0.95, 0.95, FIELD, { rough: 0.04, taper: [0.85, 0.85] }), box(-hx + 0.3, 0, E + 6.3, E + 6.7, 1, 1, '#756b62'));
  const f = hz + 0.36;
  blocks.push(box(0.8, f, 0, SCALE.door + 0.3, SCALE.doorHalf + 0.28, 0.1, OAKDARK, thin), box(0.8, f + 0.08, 0, SCALE.door, SCALE.doorHalf, 0.1, '#5f7f86', thin), box(0.8, f + 0.7, -2, 0.12, 1.3, 0.6, '#a0958a'));
  for (const x of [-2.6, 3.7]) {
    blocks.push(box(x, f - 0.06, 1.35, 2.95, 0.72, 0.1, OAKDARK, thin), box(x, f + 0.1, 1.5, 2.8, 0.05, 0.08, OAKDARK, thin));
    glow.push(box(x, f, 1.5, 2.8, 0.55, 0.1, LAMP, thin));
  }
  // ricks of dry peat with rounded backs, in courses like bricks
  const rick = (x: number, z: number, half: number, turn: number) => { for (let j = 0; j < 6; j++) blocks.push(box(x, z, j ? j * 0.58 : -2, (j + 1) * 0.58, half - [0, 0, 0.1, 0.25, 0.5, 0.95][j], [1.5, 1.5, 1.42, 1.25, 0.95, 0.5][j], PEAT[j % 3], { turn, rough: 0.015 })); };
  rick(10.6, -2.6, 4, Math.PI / 2 + 0.1); rick(8.2, 8.2, 3, 0.25);
  // the cut: dark steps in the ground, and turfs leaning against each other
  blocks.push(box(-6, 15, DEEP, 0.25, 8.5, 4.2, PEAT[2], { turn: 0.12, rough: 0.03 }), box(-6.4, 17.9, DEEP, 0.75, 8.2, 1.7, PEAT[1], { turn: 0.12, rough: 0.03 }), box(-6.6, 19.6, DEEP, 1.2, 8.6, 1.4, PEAT[0], { turn: 0.12, rough: 0.03 }), ...[-13.5, -9, -4.5, 0].map((x, i) => round(x, 21.8 - i * 0.55, -1.5, 1.2 + (i % 2) * 0.15, 5.4, 1.3, 9, i % 2 ? GRASS : '#97904c', { rough: 0.05 })));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const x = -12.4 + i * 2.5 + j * 0.8, z = 14.4 - i * 0.3 - j * 2.1 + 0.8;
    blocks.push(...ring(4, (a) => box(x + cos(a) * 0.42, z + sin(a) * 0.42, 0, 1.15, 0.13, 0.24, PEAT[(i + j) % 3], { ...thin, turn: -a, lean: [-cos(a) * 0.3, -sin(a) * 0.3] })), box(x, z, 1.1, 1.32, 0.42, 0.22, PEAT[1], { ...thin, turn: i }));
  }
  // a barrow and a spade
  blocks.push(box(3.6, 13.2, 0.55, 1.2, 1.1, 0.6, PLANK, { ...thin, taper: [1.2, 1.25] }), box(3.6, 13.2, 1.1, 1.6, 1, 0.55, PEAT[0], { ...thin, taper: [0.7, 0.6] }), box(5, 13.2, 0, 0.8, 0.4, 0.08, OAKDARK, thin), ...[-1, 1].flatMap((s) => [box(2, 13.2 + s * 0.55, 0.75, 0.88, 1, 0.06, OAKDARK, thin), box(2.9, 13.2 + s * 0.5, -0.5, 0.7, 0.07, 0.07, OAKDARK, thin)]));
  blocks.push(box(1.6, 17.6, 0.6, 2.5, 0.06, 0.06, PLANK, { ...thin, lean: [0.25, 0] }), box(1.6, 17.6, -0.3, 0.75, 0.22, 0.05, '#b9bfc3', thin));
  return { blocks, glow, lights: [{ x: 0.5, y: 2.2, z: f, r: 7 }], smoke: [{ x: -hx + 0.3, y: E + 6.7, z: 0, color: '#dfe3e8' }] };
}

/* ---------- Granite tor ---------- */

const TORS = ['#b0aaa3', '#a19b95', '#bab3a9'];

/** Slabs of granite, rounded by the wind and cracked into blocks. The tallest stack is flat on top and wide enough to land on. */
export function tor(): Block[] {
  const blocks: Block[] = [];
  /** One block with worn edges: narrow below, widest in the middle, sloping in towards its top. */
  const lump = (x: number, z: number, y: number, top: number, r: number, i: number, cap = 0.72) => {
    const h = top - y, color = TORS[i % 3], more: Extra = { rough: 0.06, turn: i * 0.9 }, a = y + Math.min(1.1, h * 0.25), b = top - Math.min(1.9, h * 0.38);
    blocks.push(round(x, z, y, a, r * 0.86, r, 9, TORS[1], more), round(x, z, a, b, r, r * 0.96, 9, color, more), round(x, z, b, top, r * 0.96, r * cap, 9, i % 5 === 2 ? LICHEN : color, more));
  };
  blocks.push(round(0, 0, DEEP, 2.4, 28, 20, 13, '#8d8c56', { rough: 0.05 }));
  // [x, z, foot, top, radius]: each layer is two or three blocks grown together, no two layers alike
  ([
    // the great stack
    [-6.5, 1.5, -4, 8.6, 8.2], [5.5, -2.5, -4, 7.4, 8.6], [2.5, 6, -4, 6.2, 6.6],
    [-4.6, 0.6, 7, 14.6, 7.4], [5.4, -0.6, 7, 13.2, 7.2],
    [-3.6, 0.8, 13, 16.6, 8.2], [5, -1.4, 12.8, 16.4, 7.6],
    [-1.6, -0.6, 16, 24.4, 7.2], [5.2, 0.8, 16, 21.6, 5.2],
    [-3.4, 0.4, 24, 27, 5.8], [2.6, -0.6, 24, 27.4, 6.4],
    // its neighbours
    [20, 6, -5, 7.4, 6.4], [23.5, 2.6, -5, 5, 5], [20.4, 5.6, 7, 13.8, 5.4], [20, 6, 13.4, 16, 6], [20.6, 5.4, 15.7, 19.6, 4.2],
    [-20, 7, -5, 6.2, 6], [-16.4, 11, -5, 4.4, 4.6], [-19.4, 7.2, 5.9, 11.4, 4.6], [-19, 7, 11, 13, 5.2],
    [-6, -17, -5, 5.2, 5.6], [-10.6, -14.6, -5, 3.8, 4.6], [-6.4, -16.6, 4.9, 7.6, 4.8],
    // blocks that have come down
    [25, -11, -4, 3, 3.2], [-26, -6, -4, 2.4, 2.8], [8, 20, -4, 3, 3.6], [-9, 22, -4, 1.8, 2.3], [14, -21, -4, 2.4, 2.7], [-24, 20, -4, 1.5, 2], [29, 15, -4, 1.8, 2.2], [2, 25.5, -4, 1.3, 1.7],
  ] as const).forEach(([x, z, y, top, r], i) => lump(x, z, y, top, r, i));
  lump(0, 0, 26.6, 31.4, 9.6, 2, 0.88); // flat enough to land on
  return blocks;
}
