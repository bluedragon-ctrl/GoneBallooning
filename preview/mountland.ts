import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Extra } from '../src/data/blocks';
import type { Light, Smoke } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { put } from '../src/data/steppeland';

/** Drafts of the landmarks of the Mountains. */
export interface Place { blocks: Block[]; glow: Block[]; lights: Light[]; smoke: Smoke[]; fires: { x: number; y: number; z: number }[] }
const place = (p: Partial<Place>): Place => ({ blocks: [], glow: [], lights: [], smoke: [], fires: [], ...p });

const ROCK = ['#8f8a82', '#817c76', '#9b948a', '#76726e'], STONE = '#a89f92', PALE = '#b9b0a2', OLD = '#8f877d', DARK = '#5d5652', BEAM = '#5e4334', PLANK = '#9a7250', DOOR = '#6b4a35', LAMP = '#ffcf73', GOLD = '#d8a83c', BRASS = '#cf9a3a';
const hash = (i: number) => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };

/* ---------- Prayer flags ---------- */

/** A line between two points that sags, with small flags along it. */
export interface Line { from: readonly [number, number, number]; to: readonly [number, number, number]; sag: number }
/** Blue, white, red, green, yellow, always in this order: sky, air, fire, water, earth. */
export const FLAGS = ['#2f6fb5', '#f4f1e8', '#cf3f35', '#3f9a5a', '#efbd3a'];
/** A tall pole in a heap of stones, from which lines of small flags run out to all sides. */
export function prayerFlags(): Place & { lines: Line[] } {
  const b: Block[] = [], H = 15, lines: Line[] = [], heap = (x: number, z: number, r: number, i: number) => b.push(round(x, z, DEEP, r * 0.55, r * 1.25, r, 7, ROCK[i % 4], { rough: 0.1, turn: i }), round(x + 0.1, z, r * 0.5, r * 1.15, r * 0.85, r * 0.45, 6, ROCK[(i + 2) % 4], { rough: 0.12, turn: i * 2 }));
  heap(0, 0, 2.9, 0); b.push(round(0, 0, 3.1, 4.2, 1.35, 0.7, 6, ROCK[2], { rough: 0.12 }));
  b.push(round(0, 0, 2, H, 0.24, 0.17, 6, BEAM), round(0, 0, H, H + 0.35, 0.45, 0.5, 8, GOLD, thin), round(0, 0, H + 0.35, H + 1.5, 0.42, 0.05, 8, GOLD, thin));
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.32 + 0.16 * sin(i * 5), q = 14.5 + 2.4 * sin(i * 3.1), x = cos(a) * q, z = sin(a) * q; heap(x, z, 0.85, i); b.push(box(x, z, -1, 1.9, 0.09, 0.09, BEAM, thin)); lines.push({ from: [0, H - 0.3 - (i % 3) * 0.5, 0], to: [x, 1.75, z], sag: 1.7 }); }
  // flat stones with carved signs lean against the heap
  for (const a of [0.9, 1.5, 2.2]) b.push(box(cos(a) * 3.9, sin(a) * 3.9, -0.6, 1.5, 0.62, 0.13, '#b9b1a6', { ...thin, turn: Math.PI / 2 - a, lean: [-cos(a) * 0.5, -sin(a) * 0.5], taper: [0.8, 1] }));
  return { ...place({ blocks: b }), lines };
}

/* ---------- Wizard tower ---------- */

const BLUE = ['#3b5a94', '#34508a', '#4567a3', '#2f477c'];
/** Its walls sway a little on the way up, like a tower that was grown and not built. */
export function wizardTower(magic = '#7be0d0'): Place {
  const b: Block[] = [], glow: Block[] = [], C = 18;
  const crag: [number, number][] = [[DEEP, 17], [2, 13.5], [9, 10.2], [15, 8.4], [C, 8]];
  const wide = (y: number) => { for (let i = 1; i < crag.length; i++) if (y <= crag[i][0]) { const [a, r] = crag[i - 1], [c, q] = crag[i]; return r + ((y - a) / (c - a)) * (q - r); } return 8; };
  crag.slice(1).forEach(([y, r], i) => b.push(round(0, 0, crag[i][0], y, crag[i][1], r, 9, ROCK[i], { rough: 0.06, turn: i * 0.2 })));
  b.push(round(-9, -6, DEEP, 9, 6, 2, 6, ROCK[1], { rough: 0.1, lean: [2, 1] }), round(9, -8, DEEP, 6, 5, 1.6, 6, ROCK[2], { rough: 0.1 }), round(0, 0, C - 0.1, C + 0.25, 7.6, 7.2, 9, '#8a9060'));
  // a stair winds up around the crag to the door in front
  const N = 48, end = Math.PI / 2 - 0.42;
  for (let i = 0; i < N; i++) { const y = ((i + 1) / N) * C, a = end - (N - 1 - i) * 0.118, q = wide(y) + 0.5; b.push(box(cos(a) * q, sin(a) * q, y - 1.6, y + 0.1, 1.5, 0.75, i % 2 ? PALE : STONE, { turn: -a, taper: [1, 1] })); }
  const WALL = ['#b3a996', '#aca28f', '#b8af9d', '#a79d8b'];
  const axis: [number, number, number, number][] = [[0, C, 0, 5], [0.5, C + 5, 0.1, 4.4], [1.2, C + 11, 0.1, 4], [0.9, C + 18, 0, 3.7], [-0.3, C + 25, 0, 3.6], [-0.7, C + 31, 0, 3.8]];
  axis.slice(1).forEach((k, i) => b.push(...limb([axis[i], k], 8, WALL[i % 4], { rough: 0.012 })));
  b.push(round(0, 0, C - 1, C + 1.1, 5.8, 5.4, 8, OLD, { rough: 0.03 }));
  for (const i of [2, 4]) { const [x, y, z, r] = axis[i]; b.push(round(x, z, y - 0.35, y + 0.35, r + 0.35, r + 0.35, 8, OLD)); }
  const F = C + 34, X = -0.7; // floor of the room at the top
  b.push(round(X, 0, C + 31, F - 0.5, 3.8, 6.9, 8, WALL[1]), round(X, 0, F - 0.5, F, 8.2, 8.2, 16, PALE), round(X, 0, F, F + 7.4, 5.3, 5.5, 8, WALL[2]), round(X, 0, F + 7.2, F + 7.9, 5.9, 5.9, 8, OLD));
  // railing of the balcony
  b.push(...ring(16, (a) => box(X + cos(a) * 7.8, sin(a) * 7.8, F, F + 1.15, 0.13, 0.13, BEAM, thin)), ...ring(16, (a, i) => { const q = 7.8 * cos(Math.PI / 16), t = a + Math.PI / 16; return box(X + cos(t) * q, sin(t) * q, F + 1.1, F + 1.28, 0.12, 1.58, i % 2 ? PLANK : BEAM, { ...thin, turn: -t }); }));
  // a hat of blue slates that bends over at its tip
  const hat: [number, number, number, number][] = [[X, F + 7.6, 0, 7.6], [X + 0.2, F + 10, 0, 5.6], [X + 0.5, F + 14, 0, 4], [X + 1.1, F + 18.5, 0, 2.7], [X + 2.3, F + 23, 0, 1.6], [X + 4.4, F + 26.4, 0, 0.75], [X + 6.9, F + 27.9, 0, 0.12]];
  hat.slice(1).forEach((k, i) => b.push(...limb([hat[i], k], 8, BLUE[i % 4])));
  b.push(round(X + 7, 0, F + 27.5, F + 28.1, 0.2, 0.5, 6, GOLD, thin), round(X + 7, 0, F + 28.1, F + 28.8, 0.5, 0.15, 6, GOLD, thin));
  // a small turret on its side, also with a hat
  const tx = -4.6, ty = C + 15;
  b.push(round(tx + 1.6, 1, ty - 4.5, ty, 0.4, 2.3, 8, OLD, { lean: [-1.6, 0] }), round(tx, 1, ty, ty + 5.4, 2.2, 2.2, 8, WALL[0]), round(tx, 1, ty + 5.2, ty + 8.6, 3.1, 1.5, 8, BLUE[1], { lean: [-0.2, 0] }), round(tx - 0.2, 1, ty + 8.6, ty + 13.4, 1.5, 0.08, 8, BLUE[2], { lean: [-1.3, 0] }));
  const face = Math.cos(Math.PI / 8), win = (x: number, z: number, y: number, tall: number, half: number) => { b.push(box(x, z, y - 0.25, y + tall + 0.25, half + 0.25, 0.12, DARK, thin), box(x, z + 0.16, y, y + tall, 0.06, 0.06, DARK, thin)); glow.push(box(x, z + 0.06, y, y + tall, half, 0.12, LAMP, { ...thin, taper: [0.8, 1] })); };
  win(1.1, 4.12 * face + 0.05, C + 9.3, 1.9, 0.6); win(0.1, 3.68 * face + 0.1, C + 20.2, 1.9, 0.6); win(tx, 1 + 2.2 * face, ty + 2, 1.7, 0.5);
  b.push(box(0, 5.0 * face, C + 0.2, C + SCALE.door + 0.5, SCALE.doorHalf + 0.35, 0.5, OLD, thin), box(0, 5.0 * face + 0.5, C + 0.2, C + SCALE.door + 0.2, SCALE.doorHalf, 0.12, '#7a4a35', { ...thin, taper: [0.85, 1] }));
  // the round window, whose colour changes at night
  const wz = 5.35 * face, wy = F + 4.1, O = [0, 0.62, 1.15, 1.5, 1.68], disc = (r: number, z: number, color: string): Block[] => [-1, 1].flatMap((s) => O.slice(1).map((_, i) => { const lo = O[i] / 1.68 * r, hi = O[i + 1] / 1.68 * r, u = Math.sqrt(r * r - lo * lo), e = Math.max(0.15, Math.sqrt(Math.max(0, r * r - hi * hi))); return s > 0 ? box(X, z, wy + lo, wy + hi, u, 0.12, color, { ...thin, taper: [e / u, 1] }) : box(X, z, wy - hi, wy - lo, e, 0.12, color, { ...thin, taper: [u / e, 1] }); }));
  b.push(...disc(2.05, wz + 0.06, GOLD), box(X, wz + 0.3, wy - 1.68, wy + 1.68, 0.07, 0.05, BRASS, thin), box(X, wz + 0.3, wy - 0.07, wy + 0.07, 1.68, 0.05, BRASS, thin)); glow.push(...disc(1.68, wz + 0.16, magic));
  // the way out to the balcony, and a telescope of brass
  b.push(box(X + 5.4 * face, 0, F, F + SCALE.door, 0.14, SCALE.doorHalf, DOOR, thin));
  const T = [X + 5.1, 4.9] as const, tube = (a: number, c: number, r: number, color: string) => round(T[0] + a * 0.72, T[1] + a * 0.72, F + 2 + a * 0.62, F + 2 + c * 0.62, r, r, 7, color, { ...thin, lean: [(c - a) * 0.72, (c - a) * 0.72] });
  b.push(...ring(3, (a) => box(T[0] + cos(a) * 0.75, T[1] + sin(a) * 0.75, F, F + 2, 0.07, 0.07, BEAM, { ...thin, lean: [-cos(a) * 0.7, -sin(a) * 0.7] })), tube(-1.5, 0.3, 0.26, BRASS), tube(0.3, 2, 0.36, '#e0b04a'), tube(2, 2.4, 0.46, BRASS));
  // a crooked chimney
  b.push(box(X - 3.4, -2.4, F + 7, F + 12.4, 0.6, 0.6, OLD, { lean: [-0.7, 0] }), box(X - 4.1, -2.4, F + 12.2, F + 12.7, 0.8, 0.8, DARK));
  return place({ blocks: b, glow, lights: [{ x: X, y: wy, z: wz + 1, r: 13 }], smoke: [{ x: X - 4.1, y: F + 13, z: -2.4, color: '#b9a6d8' }] });
}

/* ---------- Castle ruin ---------- */

/** Walls of a castle on its rock, broken to different heights. */
export function castleRuin(): Place {
  const b: Block[] = [], W = ['#a39a8c', '#989083', '#aca395', '#8f877b'], T = 1.3;
  b.push(round(0, 0, -30, -2.5, 47, 37, 12, ROCK[0], { rough: 0.05 }), round(0, 0, -2.6, 0.6, 37, 31, 12, ROCK[1], { rough: 0.05 }), round(0, 0, 0.5, 1, 28.5, 28, 12, '#8a9060'));
  let n = 0;
  /** A wall from one point to the next; each share of it has its own height, and full ones keep their battlements. */
  const wall = (x0: number, z0: number, x1: number, z1: number, tops: number[], full = 12) => {
    const L = Math.hypot(x1 - x0, z1 - z0), turn = -Math.atan2(z1 - z0, x1 - x0), w = L / tops.length;
    tops.forEach((h, i) => { const k = (i + 0.5) / tops.length, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; n++;
      b.push(box(x, z, -4, h, w / 2 + 0.05, T, W[n % 4], { turn, ...(h < full ? { taper: [1, 0.86], rough: 0.035 } : {}) }));
      if (h >= full) { b.push(box(x, z, h - 0.9, h, w / 2 + 0.05, T + 0.3, W[(n + 1) % 4], { turn })); for (const s of [-0.25, 0.25]) b.push(box(x + cos(turn) * s * w, z - sin(turn) * s * w, h, h + 1.5, w * 0.14, T, W[2], { turn })); }
      else if (h > 3) b.push(box(x + 0.4, z, h - 0.3, h + 0.5 + hash(n) * 1.4, w * 0.2, T * 0.75, W[(n + 2) % 4], { turn, rough: 0.06 }));
    });
  };
  const slit = (x: number, z: number, y: number, side: 'z' | 'x') => b.push(box(x, z, y, y + 2.1, side === 'z' ? 0.4 : 0.14, side === 'z' ? 0.14 : 0.4, DARK, thin));
  const tower = (x: number, z: number, r: number, h: number, crown = true) => {
    b.push(round(x, z, -5, 2, r * 1.16, r * 1.02, 12, W[3], { rough: 0.02 }), round(x, z, 2, h, r * 1.02, r * 0.95, 12, W[n++ % 4], crown ? {} : { rough: 0.03 }));
    if (crown) b.push(round(x, z, h - 1.1, h, r * 0.96, r * 1.13, 12, OLD), round(x, z, h, h + 0.5, r * 1.13, r * 1.13, 12, W[2]), ...ring(6, (a) => box(x + cos(a) * r, z + sin(a) * r, h + 0.5, h + 2, 0.5, r * 0.26, W[1], { turn: -a })));
    for (let y = 5; y < h - 4; y += SCALE.storey) slit(x, z + r * 0.965, y, 'z');
  };
  // the front with its gate between two towers
  for (const s of [-1, 1]) tower(s * 6.4, 21, 3.7, s < 0 ? 19 : 14, s < 0);
  b.push(box(0, 20.4, 7.6, 14, 3.2, 2.2, W[0]), box(0, 20.4, 13.2, 14, 3.4, 2.5, OLD), ...[-2.4, 0, 2.4].map((x) => box(x, 22.2, 14, 15.4, 0.7, 0.5, W[2])));
  for (const s of [-1, 1]) b.push(box(s * 2.85, 20.4, 5.4, 7.7, 0.12, 2.2, W[1], { taper: [12, 1], lean: [-s * 1.3, 0] }));
  for (const x of [-1.6, -0.5, 0.6, 1.7]) b.push(box(x, 21.4, 4.9 + Math.abs(x) * 0.2, 8, 0.12, 0.12, '#4a403c', { ...thin, taper: [1, 1] })); // what is left of the portcullis
  for (let i = 0; i < 4; i++) b.push(box(0, 23.4 + i * 1.6, -5, 1.05 - i * 0.42, 2.6, 0.82, i % 2 ? '#8d8477' : '#968c7f'));
  tower(-22, 16, 4.2, 22); tower(-20, -15, 4.6, 12, false);
  wall(-18, 17, -9.8, 20, [12, 12]); wall(9.8, 20, 20, 14, [10.5, 7.5, 4]); wall(-22.4, 12, -21, -11, [12, 12, 9.6, 6.2, 3.2]);
  wall(-15.6, -17, -2, -20, [8.4, 5, 3.4]); wall(22, 9, 22.5, -9, [2.2, 2.8, 6.4, 9]);
  // a tower whose outer half has fallen
  [7, 4, 4, 5, 8, 11, 16, 19, 19, 16, 13, 10].forEach((h, i) => { const a = (i / 12) * Math.PI * 2; for (let y = -5; y < h; y += 4) b.push(box(22 + cos(a) * 4, -13 + sin(a) * 4, y, Math.min(h, y + 4), 0.8, 1.2, W[((y + 5) / 4) % 4], { turn: -a })); });
  b.push(round(22, -13, -4, 3.4, 3.6, 3.2, 9, ROCK[1], { rough: 0.08 }));
  // the keep: whole up to the third floor, then only two walls are left
  const kx = 3, kz = -10, K = 7;
  b.push(box(kx, kz, -4, 3, K + 0.7, K + 0.7, W[3], { taper: [0.95, 0.95] }), box(kx, kz, 3, 25, K, K, '#9d9486', { taper: [0.97, 0.97] }), box(kx, kz, 13.3, 13.9, K + 0.15, K + 0.15, OLD));
  const R = K * 0.97 - 0.8;
  // walls that broke off in steps, course by course
  const top = (along: 'x' | 'z', s: number, hs: number[]) => { const wide = (K * 0.97 * 2) / hs.length, step = 2;
    for (let y = 0; y < 14; y += step) for (let i = 0; i < hs.length;) { if (hs[i] <= y) { i++; continue; } let j = i; while (j < hs.length && hs[j] > y) j++;
      const u = ((i + j) / 2) * wide - K * 0.97, w = ((j - i) * wide) / 2, h = Math.min(step, 14 - y); b.push(box(kx + (along === 'x' ? u : s * R), kz + (along === 'x' ? s * R : u), 25 + y - 0.1, 25 + y + h, along === 'x' ? w : 0.8, along === 'x' ? 0.8 : w, W[(y / 2 + (along === 'x' ? 0 : 1)) % 4])); i = j; } };
  top('x', -1, [14, 14, 14, 14, 11, 8, 5]); top('z', -1, [14, 14, 14, 11, 8, 5, 2]); top('z', 1, [6, 4, 2, 0, 0, 1, 2]); top('x', 1, [3, 1, 0, 0, 0, 1, 2]);
  b.push(box(kx - 1.2, kz - R + 1, 33, 33.5, 5, 0.5, OLD), box(kx - R + 1, kz - 1.8, 33, 33.5, 0.5, 4.2, OLD), box(kx - 2, kz - R + 0.85, 29.2, 31.4, 0.55, 0.1, DARK, thin), box(kx + 1.6, kz - R + 0.85, 29.2, 31.4, 0.55, 0.1, DARK, thin), box(kx - R + 0.85, kz - 2, 29.2, 31.4, 0.1, 0.55, DARK, thin));
  for (const i of [0, 2, 4]) b.push(box(kx - K * 0.97 + 0.95 + i * 1.0, kz - R, 39, 40.6, 0.6, 0.8, W[2]));
  for (const i of [2, 4]) b.push(box(kx - R, kz - K * 0.97 + 0.95 + i, 39, 40.6, 0.8, 0.6, W[1]));
  for (const x of [-3.4, 0, 3.4]) { slit(kx + x, kz + K, 17.5, 'z'); if (x) slit(kx + x, kz + K, 8.5, 'z'); }
  for (const z of [-3, 3]) { slit(kx + K, kz + z, 9, 'x'); slit(kx + K, kz + z, 18, 'x'); slit(kx - K, kz + z, 18, 'x'); }
  b.push(box(kx, kz + K + 0.05, 5, 5 + SCALE.door + 0.6, SCALE.doorHalf + 0.5, 0.25, OLD, thin), box(kx, kz + K + 0.2, 5, 5 + SCALE.door, SCALE.doorHalf, 0.2, '#3f3835', thin));
  for (let i = 0; i < 9; i++) b.push(box(kx + 1.8 + i * 0.8, kz + K + 1.4, -1, 4.9 - i * 0.48, 0.42, 1.2, W[i % 4]));
  b.push(box(kx, kz + K + 1.4, -1, 5, 1.8, 1.4, W[0]));
  // the hall has lost its roof, but the arches of its windows still stand
  for (let i = 0; i < 4; i++) { const x = -16.5 + i * 3.6; b.push(box(x, 3, -2, [11, 11, 10, 6.4][i], 0.75, 0.8, W[i % 4]));
    if (i < 3) b.push(box(x + 1.8, 3, -2, 3, 1.1, 0.7, W[(i + 1) % 4]), ...(i < 2 ? [box(x + 1.8, 3, 9.6, 11, 1.1, 0.7, W[2]), ...[-1, 1].map((s) => box(x + 1.8 + s * 0.98, 3, 7.4, 9.7, 0.14, 0.6, OLD, { taper: [6, 1], lean: [-s * 0.45, 0] }))] : [])); }
  b.push(box(-17, -2.5, -2, 13, 0.8, 5.4, W[1], { taper: [1, 0.35], rough: 0.02 }));
  // fallen stones
  for (let i = 0; i < 20; i++) { const a = i * 2.4, q = 8 + 24 * hash(i + 9), r = 0.6 + 1 * hash(i + 77); b.push(box(cos(a) * q, sin(a) * q, -3, q > 27 ? r * 0.3 : 1 + r * 0.8, r, r * 0.7, W[i % 4], { turn: i, rough: 0.08 })); }
  return place({ blocks: b });
}

/* ---------- Cliff monastery ---------- */

/** White houses on wooden posts, high on a wall of rock. */
export function monastery(): Place {
  const b: Block[] = [], glow: Block[] = [], lights: Light[] = [], WHITE = ['#efe8da', '#e9e1d1', '#f3ecdf'], TILE = ['#8f4336', '#9b4b3b', '#843c31'];
  // the rock: tall slabs side by side, its face near z = 0
  for (const [x, h, w, d, c, l] of [[-27, 41, 9, 14, 1, 3], [-14, 58, 10, 17, 0, 2], [1, 67, 11, 19, 2, 1], [15, 61, 9, 17, 0, -2], [27, 45, 9, 14, 3, -4]] as const) b.push(box(x, -d - 0.4, DEEP * 2, h, w, d, ROCK[c], { rough: 0.035, taper: [0.72, 0.6], lean: [l, -d * 0.32] }));
  for (const [x, z, h, r] of [[-35, -8, 22, 9], [36, -9, 26, 9], [-23, 1, 6, 5], [22, 1, 7, 8], [6, 1, 4, 7], [-4, 0, 3, 6]] as const) b.push(round(x, z - 3, DEEP * 2, h, r * 1.2, r * 0.5, 7, ROCK[(h | 0) % 4], { rough: 0.08, lean: [0, -2] }));
  for (const [x, y, h, w, d, c] of [[-21, -5, 34, 5, 6, 2], [-6.5, -10, 52, 4.5, 6, 1], [8.5, -10, 55, 4, 6, 3], [21.5, -6, 40, 5, 6, 0], [-4, -19, 71, 6, 8, 3], [12, -16, 65, 5, 7, 2], [-17, -14, 54, 5, 7, 3], [31, -7, 30, 5, 7, 1], [-32, -7, 27, 5, 7, 2]] as const) b.push(box(x, y - 3.5, DEEP * 2, h, w, d, ROCK[c], { rough: 0.05, taper: [0.55, 0.5], lean: [x * -0.05, -d * 0.55 - h * 0.09], turn: 0.12 * Math.sin(x) }));
  const zAt = (y: number) => -0.2 - (y + 18) * 0.16; // how far the face has moved back at this height
  const house = (x: number, y: number, w: number, d: number, floors: number, roof: number, door = false) => {
    const z = zAt(y), h = floors * SCALE.storey, F = z + d, tall = roof;
    b.push(box(x, z + d / 2 - 2, y - 0.5, y, w + 0.7, d / 2 + 2.9, BEAM), box(x, z + d / 2 - 3, y, y + h, w, d / 2 + 3, WHITE[Math.round(x + 40) % 3]));
    for (let f = 1; f < floors; f++) b.push(box(x, z + d / 2 - 3, y + f * SCALE.storey - 0.35, y + f * SCALE.storey, w + 0.12, d / 2 + 3.12, BEAM));
    // a roof with wide eaves, flatter at its edge
    b.push(box(x, z + d / 2 - 3, y + h - 0.1, y + h + 0.3, w + 1.5, d / 2 + 4.5, BEAM), box(x, z + d / 2 - 3, y + h + 0.3, y + h + 0.3 + tall * 0.35, w + 1.7, d / 2 + 4.7, TILE[0], { taper: [0.74, 0.76] }), box(x, z + d / 2 - 3, y + h + 0.3 + tall * 0.35, y + h + tall, (w + 1.7) * 0.74, (d / 2 + 4.7) * 0.76, TILE[1], { taper: [0.5, 0.06] }));
    const n = Math.max(1, Math.round((w * 2) / 3.1));
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const u = x + ((i + 0.5) / n - 0.5) * w * 1.86, v = y + f * SCALE.storey + 1.35;
      if (door && !f && i === n >> 1) { b.push(box(u, F, y, y + SCALE.door + 0.2, SCALE.doorHalf + 0.2, 0.12, BEAM, thin), box(u, F + 0.08, y, y + SCALE.door, SCALE.doorHalf, 0.12, '#a5493a', thin)); continue; }
      b.push(box(u, F, v - 0.22, v + 2.02, 0.8, 0.12, BEAM, thin), box(u, F + 0.14, v, v + 1.8, 0.05, 0.06, BEAM, thin)); glow.push(box(u, F + 0.05, v, v + 1.8, 0.58, 0.12, LAMP, thin)); }
    for (const s of [-1, 1]) { b.push(box(x + s * w, F - 1.7, y + 1.1, y + 3.4, 0.12, 0.8, BEAM, thin)); glow.push(box(x + s * (w + 0.05), F - 1.7, y + 1.35, y + 3.15, 0.12, 0.58, LAMP, thin)); }
    lights.push({ x, y: y + h / 2, z: F + 1, r: 7 });
    // slanting posts that stand on the rock below, and upright ones that reach far down
    const m = Math.max(2, Math.round(w / 2));
    for (let i = 0; i < m; i++) { const u = x + (i / (m - 1) - 0.5) * 2 * (w - 0.3), drop = 9 + 3 * hash(i + x), foot = zAt(y - drop) - 0.6; b.push(box(u, foot, y - drop, y - 0.3, 0.24, 0.24, BEAM, { lean: [0, F - 0.3 - foot] }), box(u, F - 0.3 - 0.35 * (F - foot), y - drop * 0.42, y - 0.3, 0.16, 0.16, PLANK, { ...thin })); }
  };
  house(-14, 21, 5, 6, 1, 3.4, true); house(-1.5, 25, 5.6, 7.5, 2, 4.4); house(12.5, 29, 4.6, 6.5, 2, 3.8, true); house(3, 42.5, 4, 6, 1, 3.4);
  // a tower for the bell on the middle house
  const by = 25 + 9 + 4, bz = zAt(25) + 0.7;
  b.push(box(-3.6, bz, by - 3, by + 0.6, 1.5, 1.5, WHITE[0]), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => box(-3.6 + s * 1.2, bz + q * 1.2, by + 0.6, by + 3.4, 0.17, 0.17, BEAM, thin))), round(-3.6, bz, by + 1.4, by + 2.8, 0.85, 0.35, 8, BRASS, thin), box(-3.6, bz, by + 3.3, by + 6, 2.3, 2.3, TILE[2], { taper: [0.05, 0.05] }), box(-3.6, bz, by + 5.8, by + 7.6, 0.09, 0.09, GOLD, thin));
  // galleries from house to house, some of them stairs
  const way = (x0: number, y0: number, x1: number, y1: number, out = 2.6) => { const n = Math.max(2, Math.round(Math.max(Math.abs(x1 - x0) / 0.9, Math.abs(y1 - y0) / 0.5))), w = Math.abs(x1 - x0) / n / 2 + 0.04; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, z = zAt(y); b.push(box(x, z + out / 2 - 0.8, y - 0.25, y, w, out / 2 + 0.8, PLANK, { ...thin })); if (i % 2 === 0) b.push(box(x, z + out - 0.1, y, y + 1.3, 0.08, 0.08, BEAM, thin)); if (i % 4 === 1) b.push(box(x, z - 0.6, y - 3.6, y - 0.2, 0.15, 0.15, BEAM, { ...thin, lean: [0, out + 0.3] })); b.push(box(x, z + out - 0.1, y + 1.2, y + 1.34, w + 0.05, 0.07, PLANK, thin)); } };
  way(-9, 21, -7, 25); way(4.1, 25, 7.9, 29); way(12, 38.8, 7, 42.5, 2.2); way(-25, 10.5, -19, 21, 2.6); way(-17, 1, -25, 10.5, 3.4);
  // small pines that hold on to the rock are planted by the game; a lantern hangs at the foot of the stairs
  b.push(box(-15.5, 3.2, -2, 3.6, 0.14, 0.14, BEAM, thin), box(-15.5, 3.2, 3.6, 3.9, 0.5, 0.5, TILE[0], { ...thin, taper: [0.3, 0.3] })); glow.push(box(-15.5, 3.2, 2.9, 3.6, 0.28, 0.28, LAMP, thin)); lights.push({ x: -15.5, y: 3.2, z: 3.2, r: 5 });
  return place({ blocks: b, glow, lights });
}

/* ---------- Dwarf gate ---------- */

const CUT = ['#8b8782', '#827e7a', '#94908a', '#787471'];
/** A king of stone, about 34 m high, with both hands on his hammer. */
function king(): Block[] {
  const c = '#a19a90', d = '#8e877e', l = '#b0a99e';
  return [
    box(0, 0, DEEP, 3.4, 6.4, 5.6, CUT[1]), box(0, 0, 3.4, 4.6, 5.8, 5, CUT[2]),
    ...[-1, 1].map((s) => box(s * 2.4, 2.6, 4.6, 6.4, 1.5, 2.4, d, { taper: [0.85, 0.6], lean: [0, -0.7] })),
    box(0, -0.4, 5.2, 16.5, 5, 3.4, c, { taper: [0.86, 0.86] }), ...[-3.4, -1.7, 1.7, 3.4].map((x) => box(x, 2.6, 5.2, 16, 0.35, 0.5, d, { taper: [0.8, 0.8], lean: [-x * 0.12, -0.35] })), // folds of the robe
    box(0, -0.4, 16.3, 18, 4.7, 3.3, d), box(0, 2.95, 16.2, 18.1, 1.1, 0.3, GOLD), // belt
    box(0, -0.4, 17.9, 26, 4.5, 3.1, c, { taper: [1.18, 1] }), box(0, -0.4, 25.8, 27.4, 5.5, 3.2, l, { taper: [0.6, 0.75] }),
    ...[-1, 1].flatMap((s) => [round(s * 6, -0.3, 23.2, 25.6, 1.9, 2.3, 7, l), round(s * 6, -0.3, 25.6, 27, 2.3, 0.9, 7, l), box(s * 6.1, 0.1, 17.4, 24, 1.25, 1.35, c, { lean: [0, -0.2] }), ...[0, 1, 2, 3].map((i) => box(s * (5.6 - i * 1.35), 1.3 + i * 0.9, 17.2 + i * 0.28, 19.5 + i * 0.2, 1, 1.1, i < 2 ? c : l))]),
    // hammer, its head on the ground
    box(0, 4.4, 7.6, 20.6, 0.42, 0.42, '#6f6963'), box(0, 4.4, 4.6, 7.8, 2.9, 1.25, '#7d776f', { taper: [0.94, 0.9] }), box(0, 4.4, 5.7, 6.5, 2.98, 1.32, GOLD), box(0, 4.4, 20.4, 21.3, 0.75, 0.75, GOLD), box(0, 4.35, 18, 20.2, 1.5, 0.95, l),
    // head with a beard in braids and a crown
    box(0, 0, 26.8, 31.6, 2.3, 2.2, l), box(0, 2.3, 28.7, 30.1, 0.5, 0.55, l, { taper: [0.6, 0.4], lean: [0, -0.2] }), box(0, 2.2, 30.2, 30.8, 2, 0.4, d), ...[-1, 1].map((s) => box(s * 1, 2.2, 29.65, 30.2, 0.45, 0.12, '#4c4642', thin)),
    box(0, 2.5, 21.2, 28.6, 1, 0.55, '#c0b9ad', { taper: [2.4, 1.7], lean: [0, -0.5] }), ...[-1, 1].map((s) => box(s * 1.75, 2.6, 22.6, 28.4, 0.5, 0.5, '#b7b0a4', { taper: [1.4, 1.2], lean: [0, -0.7] })), ...[-1, 1].map((s) => box(s * 0.95, 2.75, 28, 28.8, 0.95, 0.4, '#cbc4b8')),
    box(0, 0, 31.4, 32.6, 2.6, 2.5, GOLD), ...[-2.1, 0, 2.1].flatMap((x) => [2.1, -2.1].map((z) => box(x, z, 32.5, 34.6 + (x ? 0 : 0.8), 0.5, 0.35, GOLD, { taper: [0.2, 0.5] }))), ...[-1, 1].map((s) => box(s * 2.25, 0, 32.5, 34.4, 0.35, 0.5, GOLD, { taper: [0.5, 0.2] })), box(0, 0, 32.4, 33.4, 2, 1.9, d, { taper: [0.6, 0.6] }),
  ];
}
/** A gate into the mountain, between two stone kings. */
export function dwarfGate(): Place {
  const b: Block[] = [], glow: Block[] = [], G = 4.2; // height of the threshold
  const rock = (x: number, z: number, y: number, top: number, w: number, d: number, c: number, more: Extra = {}) => b.push(box(x, z, y, top, w, d, ROCK[c], { rough: 0.035, ...more }));
  // the mountainside it was cut into
  rock(-26, -21, DEEP * 2, 52, 13, 19, 0, { taper: [0.6, 0.55], lean: [6, -6] }); rock(26, -21, DEEP * 2, 47, 13, 19, 1, { taper: [0.6, 0.55], lean: [-5, -6] }); rock(0, -26, 34, 66, 18, 19, 2, { taper: [0.5, 0.45], lean: [2, -8] });
  rock(-41, -18, DEEP * 2, 31, 9, 14, 3, { taper: [0.5, 0.5], lean: [5, -4] }); rock(41, -18, DEEP * 2, 26, 9, 14, 2, { taper: [0.5, 0.5], lean: [-5, -4] });
  b.push(box(0, -26, DEEP, 44, 17, 16, CUT[3]));
  // cut stone around the door, stepping inwards
  const frame = (z: number, w: number, h: number, t: number, d: number, c: string) => {
    const cut = 6; // the corners of the opening are slanted
    for (const s of [-1, 1]) b.push(box(s * (w + t / 2), z, DEEP, h + t, t / 2, d, c), box(s * (w - 0.1), z, h - cut, h + 0.1, 0.15, d - 0.05, c, { taper: [cut / 0.3, 1], lean: [-s * (cut / 2 - 0.15), 0] }));
    b.push(box(0, z, h, h + t, w + t, d, c));
  };
  frame(-6, 14.5, 36, 3.2, 3.4, CUT[1]); frame(-8, 12.4, 33.5, 2.8, 3, CUT[2]); frame(-9.6, 10.6, 31, 2.4, 2.4, CUT[0]);
  // a gable with a crown and hammer, and a row of runes
  b.push(box(0, -5.4, 39, 40.4, 19, 4.4, CUT[2]), box(0, -5.6, 40.4, 50, 17.4, 3.4, CUT[1], { taper: [0.12, 0.8] }), box(0, -5.6, 50, 53, 2.1, 2.7, CUT[2], { taper: [0.5, 0.5] }));
  b.push(box(0, -1.95, 41.6, 46.4, 0.55, 0.4, GOLD, { ...thin, lean: [0, -0.3] }), box(0, -2.15, 45, 47.2, 2.3, 0.45, GOLD, { ...thin }));
  for (const s of [-1, 1]) b.push(box(s * 7, -2, 41.4, 43.4, 2.4, 0.35, GOLD, { ...thin, taper: [0.1, 1], lean: [-s * 1.2, -0.1] }));
  const rune = (x: number, y: number, z: number, k: number, i: number) => { const s = (u: number, v0: number, v1: number, l = 0) => glow.push(box(x + u * k, z, y + v0 * k, y + v1 * k, 0.13 * k, 0.1, '#7fd0e8', { ...thin, lean: [l * k, 0] })); s(-0.35, 0, 2); [() => s(-0.35, 1, 2, 0.8), () => { s(-0.35, 0.9, 1.5, 0.8); s(-0.35, 1.4, 2, 0.8); }, () => { s(0.45, 0, 2); s(-0.35, 1, 1.6, 0.8); }, () => { s(-0.35, 1, 1.6, 0.8); s(0.45, 0.4, 1, -0.8); }, () => s(0.45, 1, 2, -0.8)][i % 5](); };
  for (let i = 0; i < 13; i++) rune((i - 6) * 2.1, 36.6, -2.52, 0.95, i * 3 + (i >> 2));
  // the two leaves of the door
  const z = -10.4, H = 31, leaf = '#5f6b70';
  b.push(box(0, z - 1.5, G, H, 10.6, 1.2, '#3c3a3c'));
  for (const s of [-1, 1]) {
    b.push(box(s * 5.3, z, G, H - 5.4, 5.15, 0.5, leaf), box(s * 3.4, z, H - 5.4, H - 0.4, 3.25, 0.5, leaf, { taper: [0.55, 1], lean: [-s * 1.4, 0] }), box(s * 7.6, z - 0.1, H - 5.5, H - 1.2, 2.8, 0.4, leaf, { taper: [0.15, 1], lean: [-s * 2, 0] }));
    const bar = (x: number, y: number, t: number, w: number, color = GOLD, more: Extra = {}) => b.push(box(s * x, z + 0.55, y, t, w, 0.16, color, { ...thin, ...more }));
    bar(0.45, G, H - 0.8, 0.28); bar(9.95, G, H - 6, 0.28); for (const y of [G + 0.3, 11.6, 19.2, 25]) bar(5.2, y, y + 0.55, 4.8);
    // angular knots in the panels
    for (const [y, k] of [[G + 3.9, 3], [15.55, 3], [22.4, 2.3]] as const) for (const e of [-1, 1]) { bar(5.2 + e * k, y, y + k, 0.26, GOLD, { lean: [-s * e * k, 0] }); bar(5.2, y - k, y, 0.26, GOLD, { lean: [s * e * k, 0] }); }
    bar(1.5, 12.6, 17.4, 0.3, '#e6bd58'); // handle
    glow.push(box(s * 0.09, z + 0.42, G, H - 1, 0.09, 0.16, '#ffb84a', thin));
  }
  // steps up to it, with room to land
  for (let i = 0; i < 7; i++) b.push(box(0, 1 + i * 1.5, DEEP, G - i * 0.6, 13.5 + i * 0.7, 9 + i * 0.1, CUT[(i * 2) % 4]));
  // paved ground in front
  b.push(box(0, 20, DEEP, 0.12, 15, 8, CUT[0]));
  for (const s of [-1, 1]) b.push(...put(king(), s * 25, 3, -s * 0.14));
  // fires in bowls of iron
  const fires = [-1, 1].map((s) => ({ x: s * 14.5, y: 8.2, z: 17.5 }));
  for (const f of fires) b.push(round(f.x, f.z, DEEP, 1.4, 2, 1.7, 8, CUT[1]), round(f.x, f.z, 1.4, 6.4, 0.9, 0.7, 8, CUT[2]), round(f.x, f.z, 6.3, 8.2, 0.9, 2.1, 8, '#4a4543'), round(f.x, f.z, 8.2, 8.45, 2.1, 2.1, 8, GOLD));
  for (const [x, zz, r] of [[-36, 8, 3], [37, 6, 3.6], [-33, 15, 1.8], [33, 14, 2.2], [-41, 0, 4]] as const) b.push(round(x, zz, DEEP, r * 1.1, r, r * 0.5, 6, ROCK[1], { rough: 0.1 }));
  return place({ blocks: b, glow, fires, lights: [...fires.map((f) => ({ x: f.x, y: f.y + 1.5, z: f.z, r: 14 }))] });
}
