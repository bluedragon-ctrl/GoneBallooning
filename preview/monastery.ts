import { box, DEEP, round, thin, type Block } from '../src/data/blocks';
import type { Light, Place } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { frame, pane, panel, PLASTER, roof, SHINGLES, start, STONE as STONE_WALL, TILES } from '../src/data/timber';

/* Draft of the cliff monastery in the look of the villages: its rock, stilts and stairs stay, the houses are new. */

const ROCK = ['#8f8a82', '#817c76', '#9b948a', '#76726e'], BEAM = '#5e4334', PLANK = '#9a7250', LAMP = '#ffcf73', GOLD = '#d8a83c', BRASS = '#cf9a3a';
const hash = (i: number) => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };
const place = (p: Partial<Place>): Place => ({ blocks: [], glow: [], lights: [], smoke: [], fires: [], ...p });

/** White houses on wooden posts, high on a wall of rock. */
export function monastery(): Place {
  const b: Block[] = [], glow: Block[] = [], lights: Light[] = [], WHITE = ['#efe8da', '#e9e1d1', '#f3ecdf'];
  // the rock: tall slabs side by side, its face near z = 0
  for (const [x, h, w, d, c, l] of [[-27, 41, 9, 14, 1, 3], [-14, 58, 10, 17, 0, 2], [1, 67, 11, 19, 2, 1], [15, 61, 9, 17, 0, -2], [27, 45, 9, 14, 3, -4]] as const) b.push(box(x, -d - 0.4, DEEP * 2, h, w, d, ROCK[c], { rough: 0.035, taper: [0.72, 0.6], lean: [l, -d * 0.32] }));
  for (const [x, z, h, r] of [[-35, -8, 22, 9], [36, -9, 26, 9], [-23, 1, 6, 5], [22, 1, 7, 8], [6, 1, 4, 7], [-4, 0, 3, 6]] as const) b.push(round(x, z - 3, DEEP * 2, h, r * 1.2, r * 0.5, 7, ROCK[(h | 0) % 4], { rough: 0.08, lean: [0, -2] }));
  for (const [x, y, h, w, d, c] of [[-21, -5, 34, 5, 6, 2], [-6.5, -10, 52, 4.5, 6, 1], [8.5, -10, 55, 4, 6, 3], [21.5, -6, 40, 5, 6, 0], [-4, -19, 71, 6, 8, 3], [12, -16, 65, 5, 7, 2], [-17, -14, 54, 5, 7, 3], [31, -7, 30, 5, 7, 1], [-32, -7, 27, 5, 7, 2]] as const) b.push(box(x, y - 3.5, DEEP * 2, h, w, d, ROCK[c], { rough: 0.05, taper: [0.55, 0.5], lean: [x * -0.05, -d * 0.55 - h * 0.09], turn: 0.12 * Math.sin(x) }));
  const zAt = (y: number) => -0.2 - (y + 18) * 0.16; // how far the face has moved back at this height
  /** Stone or plaster below, a storey of timber that juts out, a gallery, and a steep roof. */
  const house = (x: number, y: number, w: number, d: number, floors: number, cover: string, along: 'x' | 'z', door = false) => {
    const t = start(1, 1, [0, 0]), z = zAt(y), h = floors * SCALE.storey, F = z + d, wall = PLASTER[Math.round(x + 40) % 3], cz = z + d / 2 - 3, hz = d / 2 + 3;
    t.blocks.push(box(x, z + d / 2 - 2, y - 0.5, y, w + 0.7, d / 2 + 2.9, BEAM), box(x, cz, y, y + h, w, hz, floors > 1 ? STONE_WALL : wall));
    let out = 0, W = w;
    if (floors > 1) { out = 0.6; W = w + 0.4; t.blocks.push(box(x, cz + 0.3, y + SCALE.storey - 0.35, y + SCALE.storey, W + 0.15, hz + out + 0.1, BEAM), box(x, cz + 0.3, y + SCALE.storey, y + h, W, hz + 0.3, wall)); }
    const low = y + (floors - 1) * SCALE.storey, front = F + out, n = Math.max(2, Math.round(W / 1.6));
    frame(t, front, 'front', Array.from({ length: n + 1 }, (_, i) => x - W + 0.18 + (i * (2 * W - 0.36)) / n), low, y + h);
    for (const s of [-1, 1]) frame(t, x + s * W, s < 0 ? 'left' : 'right', [F - 4.6, F - 2.3, F], low, y + h);
    roof(t, x, cz + out / 2, y + h, W, hz + out / 2, cover, wall, along, along === 'x' ? 0.85 : 1.15);
    // windows as they were needed, not in even rows
    for (let i = 0; i < n; i++) if (hash(i + x) > 0.25) pane(t, x - W + ((i + 0.5) * 2 * W) / n, front, low + 1.5 + (hash(i * 7 + x) > 0.7 ? 0.4 : 0), 'front', 0.45, 1.4);
    for (const s of [-1, 1]) pane(t, x + s * W, F - 1.2, low + 1.5, s < 0 ? 'left' : 'right', 0.45, 1.4);
    if (floors > 1) for (let i = 0; i < 2; i++) pane(t, x - w / 2 + i * w, F, y + 1.6, 'front', 0.35, 1.1);
    if (door) t.blocks.push(panel(x + w - 1.3, F, y, SCALE.door + 0.2, SCALE.doorHalf + 0.2, 'front', BEAM, 0.14), panel(x + w - 1.3, F, y, SCALE.door, SCALE.doorHalf, 'front', '#6b4a35', 0.22));
    // a gallery of wood below the windows of the upper floor
    if (floors > 1) { const g = low - 0.1; t.blocks.push(box(x, front + 0.7, g - 0.25, g, W + 0.3, 0.8, PLANK, thin), box(x, front + 1.4, g + 1.1, g + 1.25, W + 0.3, 0.07, PLANK, thin));
      for (let i = 0; i <= n; i++) { const u = x - W + (i * 2 * W) / n; t.blocks.push(box(u, front + 1.4, g, g + 1.2, 0.08, 0.08, BEAM, thin), box(u, front, g - 1.6, g - 0.25, 0.1, 0.1, BEAM, { thin: true, lean: [0, 1.3] })); } }
    b.push(...t.blocks, ...t.windows); glow.push(...t.windows.map((q): Block => ({ ...q, color: LAMP, half: [q.half[0] * 0.96, q.half[1] * 1.15] })));
    lights.push({ x, y: y + h / 2, z: F + 1, r: 7 });
    // slanting posts that stand on the rock below, and upright ones that reach far down
    const m = Math.max(2, Math.round(w / 2));
    for (let i = 0; i < m; i++) { const u = x + (i / (m - 1) - 0.5) * 2 * (w - 0.3), drop = 9 + 3 * hash(i + x), foot = zAt(y - drop) - 0.6; b.push(box(u, foot, y - drop, y - 0.3, 0.24, 0.24, BEAM, { lean: [0, F - 0.3 - foot] }), box(u, F - 0.3 - 0.35 * (F - foot), y - drop * 0.42, y - 0.3, 0.16, 0.16, PLANK, { ...thin })); }
  };
  house(-14, 21, 5, 6, 1, SHINGLES[0], 'x', true); house(-1.5, 25, 5.6, 7.5, 2, TILES[0], 'x'); house(12.5, 29, 4.6, 6.5, 2, SHINGLES[1], 'z', true); house(3, 42.5, 4, 6, 1, SHINGLES[0], 'z');
  // a tower for the bell on the middle house
  const by = 25 + 9 + 4.4, bz = zAt(25) + 0.7;
  b.push(box(-3.6, bz, by - 3, by + 0.6, 1.5, 1.5, WHITE[0]), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => box(-3.6 + s * 1.2, bz + q * 1.2, by + 0.6, by + 3.4, 0.17, 0.17, BEAM, thin))), round(-3.6, bz, by + 1.4, by + 2.8, 0.85, 0.35, 8, BRASS, thin), box(-3.6, bz, by + 3.3, by + 6, 2.3, 2.3, SHINGLES[1], { taper: [0.05, 0.05] }), box(-3.6, bz, by + 5.8, by + 7.6, 0.09, 0.09, GOLD, thin));
  // galleries from house to house, some of them stairs
  const way = (x0: number, y0: number, x1: number, y1: number, out = 2.6) => { const n = Math.max(2, Math.round(Math.max(Math.abs(x1 - x0) / 0.9, Math.abs(y1 - y0) / 0.5))), w = Math.abs(x1 - x0) / n / 2 + 0.04; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, z = zAt(y); b.push(box(x, z + out / 2 - 0.8, y - 0.25, y, w, out / 2 + 0.8, PLANK, { ...thin })); if (i % 2 === 0) b.push(box(x, z + out - 0.1, y, y + 1.3, 0.08, 0.08, BEAM, thin)); if (i % 4 === 1) b.push(box(x, z - 0.6, y - 3.6, y - 0.2, 0.15, 0.15, BEAM, { ...thin, lean: [0, out + 0.3] })); b.push(box(x, z + out - 0.1, y + 1.2, y + 1.34, w + 0.05, 0.07, PLANK, thin)); } };
  way(-9, 21, -7, 25); way(4.1, 25, 7.9, 29); way(12, 38.8, 7, 42.5, 2.2); way(-25, 10.5, -19, 21, 2.6); way(-17, 1, -25, 10.5, 3.4);
  // a lantern hangs at the foot of the stairs
  b.push(box(-15.5, 3.2, -2, 3.6, 0.14, 0.14, BEAM, thin), box(-15.5, 3.2, 3.6, 3.9, 0.5, 0.5, SHINGLES[0], { ...thin, taper: [0.3, 0.3] })); glow.push(box(-15.5, 3.2, 2.9, 3.6, 0.28, 0.28, LAMP, thin)); lights.push({ x: -15.5, y: 3.2, z: 3.2, r: 5 });
  return place({ blocks: b, glow, lights });
}

