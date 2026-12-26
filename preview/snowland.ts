import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Extra } from '../src/data/blocks';
import type { Light, Ribbon, Smoke } from '../src/data/landmarks';
import { heap } from '../src/data/pinewood';
import { SCALE } from '../src/data/scale';
import { put } from '../src/data/steppeland';

/** Drafts of the landmarks of the Snowfield. Fronts look along +z, in metres. */
export interface Place { blocks: Block[]; glow: Block[]; lights: Light[]; smoke: Smoke[] }

const SNOW = '#d6dde1', SHADE = '#c6d2da', ROOFSNOW = ['#d3dade', '#d7dde1', '#d0d8dc', '#d9dfe2'], LOGS = ['#7a5540', '#6d4b39', '#855f47'], FRAME = '#4c382c', STONE = '#8a8580', LAMP = '#ffcf73', PALEWOOD = '#c79c6c', HIDE = ['#b08863', '#8f6c50'];

/** A drift of snow with a flat, soft back. */
const drift = (x: number, z: number, rx: number, rz: number, tall: number, turn = 0, color = SNOW): Block[] => [
  { x, z, y: DEEP / 3, top: tall * 0.55, half: [rx * 1.1, rz * 1.1], taper: [0.86, 0.86], sides: 10, color, turn, rough: 0.03 },
  { x, z, y: tall * 0.55, top: tall, half: [rx * 0.946, rz * 0.946], taper: [0.5, 0.5], sides: 10, color, turn, rough: 0.03 },
];
/** A ball of snow, y at its foot. */
const ball = (x: number, z: number, y: number, r: number, color = SNOW, sides = 10): Block[] => {
  const S = [[0, 0.5], [0.22, 0.83], [0.6, 1], [1.05, 0.99], [1.45, 0.82], [1.72, 0.5], [1.84, 0.16]] as const;
  return S.slice(1).map(([t, w], i) => round(x, z, y + S[i][0] * r, y + t * r, S[i][1] * r, w * r, sides, color));
};
/** A sledge along x with runners that curl up in front. */
const sledge = (load: Block[] = []): Block[] => [
  ...[-1, 1].flatMap((s) => [box(-0.1, s * 0.62, 0.04, 0.18, 2.1, 0.07, FRAME, thin), box(2.05, s * 0.62, 0.06, 0.95, 0.14, 0.07, FRAME, { ...thin, lean: [0.45, 0], taper: [0.6, 1] }), ...[-1.4, 0, 1.3].map((x) => box(x, s * 0.62, 0.1, 0.62, 0.07, 0.07, FRAME, thin))]),
  ...[-0.5, 0, 0.5].map((z) => box(-0.1, z, 0.6, 0.72, 1.9, 0.2, PALEWOOD, thin)), ...[-1, 1].map((s) => box(-1.8, s * 0.6, 0.6, 1.9, 0.06, 0.06, FRAME, { ...thin, lean: [-0.3, 0] })), box(-2.1, 0, 1.82, 1.94, 0.07, 0.68, FRAME, thin), ...load,
];

/* ---------- Hunter's cabin ---------- */

/** A small log cabin sunk in snow, and a store on two posts that keeps meat away from wolves and bears. */
export function cabin(): Place {
  const blocks: Block[] = [], glow: Block[] = [], hx = 5.2, hz = 3.8, course = 0.62, rows = 8, E = course * rows + 0.3, tall = 4.9;
  blocks.push(box(0, 0, DEEP, 0.1, hx + 0.3, hz + 0.3, STONE, { rough: 0.03 }), box(0, 0, 0, E, hx - 0.1, hz - 0.1, FRAME));
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
    const y = i * course, paint = LOGS[(i + (s > 0 ? 1 : 0)) % 3];
    blocks.push(box(0, s * hz, y, y + course - 0.07, hx + 0.7, 0.32, paint), box(s * hx, 0, y + course / 2, y + course * 1.5 - 0.07, 0.32, hz + 0.7, paint));
  }
  // boards under a thick load of snow that hangs over the eaves
  const o = hz + 1.3;
  blocks.push(box(0, 0, E - 0.1, E + tall - 0.4, hx + 0.1, hz + 0.2, '#93694c', { taper: [1, 0.04] }));
  for (const s of [-1, 1]) {
    blocks.push(
      box(0, s * o, E - 1.05, E + tall - 0.35, hx + 1.1, 0.2, FRAME, { lean: [0, -s * o] }),
      // it hangs lower in some places than in others
      ...[0, 1, 2, 3, 4].flatMap((i) => { const w = (hx + 1.25) / 5, x = (i - 2) * 2 * w, d = 0.62, c = ROOFSNOW[(i + (s > 0 ? 0 : 1)) % 4]; return [
        box(x, s * (o - 0.05), E - 0.75, E + tall + 0.35, w, d, c, { lean: [0, -s * (o - 0.05)], taper: [1, 0.8] }), box(x, s * (o + 0.1), E - 1.1 - 0.16 * sin(i * 3), E - 0.45, w, d - 0.08, c, { taper: [1, 1.1] })]; }),
      ...[-5.4, -4.1, -3.2, 2.9, 4.4, 5.5].map((x, i) => box(x, s * (o + 0.3), E - 1.8 - 0.35 * sin(i * 5), E - 1.05, 0.02, 0.02, '#bfe0ee', { ...thin, taper: [5, 5] })), // icicles
    );
  }
  blocks.push(box(0, 0, E + tall - 0.35, E + tall + 0.62, hx + 1.2, 0.85, SNOW, { taper: [0.99, 0.45] }));
  const front = hz + 0.36, D = -1.2;
  blocks.push(box(D, front, 0, SCALE.door + 0.25, SCALE.doorHalf + 0.25, 0.1, FRAME, thin), box(D, front + 0.08, 0, SCALE.door, SCALE.doorHalf, 0.1, '#a4683a', thin), box(D + 0.5, front + 0.2, 1.3, 1.6, 0.06, 0.05, FRAME, thin));
  for (const x of [2.4, -4]) {
    const w = x > 0 ? 0.95 : 0.7;
    blocks.push(box(x, front, 1.3, 3.2, w + 0.2, 0.1, FRAME, thin), box(x, front + 0.14, 1.5, 3, 0.06, 0.08, FRAME, thin), box(x, front + 0.14, 2.2, 2.3, w, 0.08, FRAME, thin), box(x, front + 0.2, 1.24, 1.48, w + 0.25, 0.24, SNOW, thin));
    glow.push(box(x, front + 0.06, 1.5, 3, w, 0.1, LAMP, thin));
  }
  blocks.push(box(hx + 0.36, 0, 1.6, 3, 0.1, 0.75, FRAME, thin)); glow.push(box(hx + 0.42, 0, 1.75, 2.85, 0.1, 0.55, LAMP, thin));
  // chimney
  blocks.push(box(3, -1.4, E, E + 6.4, 0.8, 0.8, STONE, { rough: 0.05 }), box(3, -1.4, E + 6.3, E + 6.7, 1, 1, '#6f6964'), ...[-1, 1].map((s) => box(3 + s * 0.78, -1.4, E + 6.7, E + 6.95, 0.22, 1, SNOW, thin)));
  // snow has blown up against the back and the side, and lies to both sides of the way in
  blocks.push(...drift(-0.5, -hz - 1.2, 7.2, 2.6, 2.9, 0.05), ...drift(-hx - 1.4, -1.6, 2.2, 4, 2.2, 0.1, SHADE), ...drift(1.9, front + 1.5, 2.3, 0.9, 0.95), ...drift(-4.6, front + 1.4, 2, 1, 1.05, 0.2));
  // firewood under a roof of its own
  const W = hx + 1.6;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) blocks.push(box(W, -3 + i * 0.72, j * 0.5 - (j ? 0 : 2), j * 0.5 + 0.45, 0.75, 0.31, (i + j) % 2 ? '#dcb583' : PALEWOOD, thin));
  blocks.push(box(W, -1.9, 2.05, 2.5, 1.05, 1.75, SNOW, { taper: [0.8, 0.9] }));
  // skis and a shovel by the door
  for (const [x, l] of [[0.25, 0.1], [0.6, 0.22]] as const) blocks.push(box(x, front + 0.75, 0, 3.3, 0.11, 0.05, PALEWOOD, { ...thin, lean: [l, -0.5] }));
  // the store: a small house on two stumps of tall trees, with a ladder
  const T = { x: -13, z: 1.5, y: 5 };
  for (const s of [-1, 1]) blocks.push(...limb([[T.x + s * 1.9, DEEP / 3, T.z, 0.62], [T.x + s * 1.75, 0.7, T.z, 0.42], [T.x + s * 1.6, T.y, T.z, 0.34]], 7, LOGS[0]), ...ring(4, (a) => box(T.x + s * 1.9 + cos(a) * 0.65, T.z + sin(a) * 0.65, -1, 0.5, 0.2, 0.2, LOGS[1], { ...thin, lean: [-cos(a) * 0.45, -sin(a) * 0.45] })));
  blocks.push(box(T.x, T.z, T.y - 0.1, T.y + 0.25, 2.7, 1.9, FRAME));
  for (let i = 0; i < 5; i++) blocks.push(box(T.x, T.z, T.y + 0.25 + i * 0.52, T.y + 0.72 + i * 0.52, 2.1 + (i % 2) * 0.08, 1.5 + (i % 2) * 0.08, LOGS[i % 3]));
  const R = T.y + 2.8;
  blocks.push(box(T.x, T.z, R, R + 1.7, 2.1, 1.5, LOGS[1], { taper: [1, 0.05] }), box(T.x, T.z, R + 1.5, R + 2.35, 2.6, 0.55, SNOW, { taper: [0.97, 0.5] }));
  for (const s of [-1, 1]) blocks.push(box(T.x, T.z + s * 2.15, R - 0.5, R + 2.05, 2.6, 0.42, s > 0 ? SNOW : SHADE, { lean: [0, -s * 2.05], taper: [0.98, 0.9] }));
  blocks.push(box(T.x, T.z + 1.62, T.y + 0.35, T.y + 2.35, 0.62, 0.08, '#a4683a', thin));
  for (const s of [-1, 1]) blocks.push(box(T.x + s * 0.5, T.z + 3.5, -0.6, T.y + 0.5, 0.09, 0.09, PALEWOOD, { ...thin, lean: [0, -1.6] }));
  for (let i = 0; i < 8; i++) { const y = 0.3 + i * 0.6; blocks.push(box(T.x, T.z + 3.5 - 1.6 * ((y + 0.6) / 6.1), y, y + 0.12, 0.5, 0.07, PALEWOOD, thin)); }
  // hides stretched on frames
  for (const [x, z, a, c] of [[-8.7, 9.6, 0.35, 0], [-12.6, 10.4, -0.1, 1]] as const) blocks.push(...put([
    ...[-1, 1].map((s) => box(s * 1.35, 0, -0.8, 3.3, 0.1, 0.1, FRAME, thin)), box(0, 0, 3.1, 3.28, 1.6, 0.09, FRAME, thin), box(0, 0, 0.5, 0.68, 1.45, 0.09, FRAME, thin),
    box(0, 0, 0.85, 1.9, 0.72, 0.05, HIDE[c], { ...thin, taper: [1.35, 1] }), box(0, 0, 1.9, 2.75, 0.97, 0.05, HIDE[c], { ...thin, taper: [0.75, 1] }), box(0, 0, 2.7, 2.95, 0.3, 0.05, HIDE[c], thin), ...[-1, 1].flatMap((s) => [box(s * 0.9, 0, 2.35, 2.75, 0.3, 0.04, HIDE[c], { ...thin, lean: [s * 0.1, 0] }), box(s * 0.75, 0, 0.75, 1.1, 0.25, 0.04, HIDE[c], thin)]),
  ], x, z, a));
  // a loaded sledge, and trunks waiting for the axe
  blocks.push(...put(sledge([box(-0.3, 0, 0.72, 1.25, 1.2, 0.55, HIDE[1], { ...thin, taper: [0.9, 0.8] }), box(-0.7, 0, 1.2, 1.6, 0.6, 0.5, '#8a9a8a', { ...thin, taper: [0.8, 0.7] }), ...[-0.9, 0.3].map((x) => box(x, 0, 0.7, 1.3, 0.05, 0.6, PALEWOOD, thin))]), 5.6, 9.2, 0.5));
  blocks.push(...put(heap(0, 0, 0.42, 2.6, 4, 3, 'x'), 12.2, 1.6, 1.25), ...put([box(0, 0, 2.05, 2.5, 2.3, 0.9, SNOW, { taper: [0.92, 0.6] })], 12.2, 1.6, 1.25), round(8.4, 5.4, -1.5, 0.95, 0.7, 0.66, 8, LOGS[1]), box(8.3, 5.4, 0.9, 2.1, 0.06, 0.06, PALEWOOD, { ...thin, lean: [-0.75, 0] }), box(8.5, 5.4, 0.9, 1.35, 0.32, 0.06, '#c9ced2', thin));
  // a lantern on a post shows the way home
  blocks.push(box(-5.6, 12.6, -1.5, 4.2, 0.13, 0.13, FRAME, thin), box(-5.1, 12.6, 4, 4.14, 0.7, 0.08, FRAME, thin), box(-4.6, 12.6, 3.75, 3.95, 0.34, 0.34, FRAME, { ...thin, taper: [0.3, 0.3] }), box(-4.6, 12.6, 3, 3.1, 0.3, 0.3, FRAME, thin));
  glow.push(box(-4.6, 12.6, 3.1, 3.75, 0.24, 0.24, LAMP, thin));
  return { blocks, glow, lights: [{ x: -0.5, y: 2.3, z: front, r: 8 }, { x: -4.6, y: 3.4, z: 12.6, r: 6 }], smoke: [{ x: 3, y: E + 6.9, z: -1.4, color: '#e3e7ec' }] };
}

/* ---------- Igloos ---------- */

const CUTSNOW = ['#d3dce1', '#cad6de', '#bfd0da', '#dae1e4'];
/** A dome of cut blocks in courses, over a darker one that shows in the joints; `way` is the length of its tunnel. */
function igloo(r: number, way: number, glow: Block[]): Block[] {
  const out: Block[] = [], rows = r > 4 ? 7 : 5, tall = r * 1.02, at = (k: number, R: number) => { const a = k * 1.42; return [cos(a) * R, sin(a) * tall * (R / r)] as const; };
  out.push(round(0, 0, DEEP, 0.3, r * 1.12, r * 1.03, 16, SNOW));
  for (let j = 0; j < rows; j++) {
    const [a, y] = at(j / rows, r), [b, v] = at((j + 1) / rows, r), n = Math.max(5, Math.round((Math.PI * 2 * a) / (r > 4 ? 1.75 : 1.5))), [ia, iy] = at(j / rows, r - 0.14), [ib, iv] = at((j + 1) / rows, r - 0.14), half = Math.PI * 0.955 / n;
    out.push(round(0, 0, iy, iv, ia, ib, 16, '#9dbacb'));
    out.push(...ring(n, (q, i) => {
      const t = q + (j % 2 ? Math.PI / n : 0) + j * 0.13, c = 0.35;
      return box(cos(t) * (a - c), sin(t) * (a - c), y + 0.03, v - 0.03, c, Math.tan(half) * a, CUTSNOW[(i * 5 + j * 3) % 4], { turn: -t, taper: [1, Math.max(0.1, b / a)], lean: [cos(t) * (b - a), sin(t) * (b - a)] });
    }));
  }
  const [top, y] = at(1, r);
  out.push(round(0, 0, y - 0.25, y + 0.12, top * 1.05, top * 0.8, 8, CUTSNOW[3]));
  // the tunnel: hoops of blocks, each a round arch of slabs, with a warm light inside
  const hoop = (z: number, d: number, w: number, h: number, color: string, more: Extra = {}) => { const A = [0, 0.3, 0.58, 0.8, 0.94, 1]; return A.slice(1).map((k, i) => { const u = Math.sqrt(1 - A[i] ** 2), e = Math.max(0.12, Math.sqrt(1 - k * k)); return box(0, z, i ? A[i] * h : -1, k * h, w * u, d, color, { taper: [e / u, 1], ...more }); }); };
  const w = r > 4 ? 1.75 : 1.4, h = r > 4 ? 2.7 : 2.2, n = Math.round(way / 0.95);
  for (let i = 0; i < n; i++) out.push(...hoop(r - 0.6 + (i + 0.5) * 0.95, 0.45, w + (i % 2) * 0.07, h + (i % 2) * 0.07, CUTSNOW[(i * 2 + 1) % 4]));
  const Z = r - 0.6 + n * 0.95;
  out.push(...hoop(Z + 0.02, 0.05, w * 0.72, h * 0.76, '#6d5b58', thin));
  glow.push(...hoop(Z + 0.05, 0.05, w * 0.6, h * 0.66, '#e39a45', thin));
  return out;
}
/** Two igloos, a rack of fish, a sledge and spears. */
export function igloos(): Place {
  const blocks: Block[] = [], glow: Block[] = [], small: Block[] = [];
  blocks.push(...igloo(5.4, 3.8, glow));
  // a pane of clear ice above the way in
  blocks.push(box(0, 4.25, 3.15, 4.15, 0.8, 0.35, '#9cc6db', { ...thin, lean: [0, -0.86] })); glow.push(box(0, 4.19, 3.3, 4, 0.58, 0.33, '#e9b863', { ...thin, lean: [0, -0.6] }));
  const s = put(igloo(3.4, 1.9, small), 10.6, 1.4, 0.55); blocks.push(...s); glow.push(...put(small, 10.6, 1.4, 0.55));
  blocks.push(...drift(-3.4, -4.6, 4, 2, 1.5, 0.6), ...drift(8.4, -2.6, 3.2, 1.5, 1.2, -0.3, SHADE));
  // fish on a rack
  const rack: Block[] = [];
  for (const q of [-1, 1]) for (const e of [-1, 1]) rack.push(box(q * 2.3, e * 0.75, -0.8, 3.2, 0.09, 0.09, FRAME, { ...thin, lean: [0, -e * 0.95] }));
  rack.push(box(0, 0, 2.86, 3, 2.7, 0.08, PALEWOOD, thin));
  for (let i = 0; i < 8; i++) { const x = -1.9 + i * 0.54, l = 0.95 + 0.2 * sin(i * 4), c = ['#8fa3ad', '#c98d74', '#a7b6bc'][i % 3]; rack.push(box(x, 0, 2.86 - l, 2.86 - l * 0.35, 0.06, 0.05, c, { ...thin, taper: [2.6, 1.4] }), box(x, 0, 2.86 - l * 0.35, 2.86, 0.156, 0.07, c, { ...thin, taper: [0.35, 0.6] }), box(x, 0, 2.62 - l, 2.86 - l, 0.17, 0.03, c, { ...thin, taper: [0.3, 1] })); }
  blocks.push(...put(rack, -8.6, 4.6, 0.35));
  blocks.push(...put(sledge([box(-0.2, 0, 0.72, 1.15, 1.3, 0.55, HIDE[0], { ...thin, taper: [0.92, 0.8] })]), 5, 11.4, -0.35));
  // spears and a paddle stuck in the snow, blocks left over
  for (const [x, z, l] of [[-3, 8.2, 0.25], [-3.5, 8.5, -0.15]] as const) blocks.push(box(x, z, -0.5, 3.4, 0.05, 0.05, PALEWOOD, { ...thin, lean: [l, 0.1] }), box(x + l, z + 0.1, 3.35, 3.95, 0.12, 0.04, '#dfe6ea', { ...thin, taper: [0.1, 0.5] }));
  for (const [x, z, y, a] of [[-6.4, -0.8, 0, 0.3], [-7.2, 0.7, 0, 0.9], [-6.7, -0.1, 0.72, 0.5]] as const) blocks.push(box(x, z, y - (y ? 0 : 0.6), y + 0.7, 0.8, 0.45, CUTSNOW[1], { turn: a }));
  return { blocks, glow, lights: [{ x: 0, y: 1.6, z: 8.8, r: 7 }, { x: 13, y: 1.4, z: 5.6, r: 5 }, { x: 0, y: 3, z: 0, r: 9 }], smoke: [] };
}

/* ---------- Snowmen ---------- */

const COAL = '#2f3036', CARROT = '#e8792f';
type Hat = 'bucket' | 'cap' | 'brim' | 'twigs' | 'none';
interface Man { x: number; z: number; k: number; turn: number; hat: Hat; scarf?: string; arms: 'up' | 'wave' | 'down'; tint?: string }
const MEN: Man[] = [
  { x: 0, z: -1.2, k: 1.35, turn: 0, hat: 'brim', scarf: '#c8402f', arms: 'up' }, { x: 4.6, z: 0, k: 1.1, turn: -0.2, hat: 'cap', scarf: '#2f7f8f', arms: 'wave', tint: '#3f8f9f' }, { x: -4.7, z: 0.2, k: 1.18, turn: 0.2, hat: 'bucket', scarf: '#d99a2f', arms: 'down' },
  { x: 7.8, z: 2.9, k: 0.9, turn: -0.35, hat: 'twigs', arms: 'up' }, { x: -8.3, z: 2.4, k: 0.95, turn: 0.4, hat: 'none', scarf: '#7a5a9a', arms: 'up' }, { x: 2.2, z: 3.1, k: 0.62, turn: -0.1, hat: 'cap', scarf: '#c8402f', arms: 'up', tint: '#c8402f' }, { x: -2, z: 3.4, k: 0.55, turn: 0.15, hat: 'none', arms: 'wave' },
];
/** One of them, with its head tipped back to look at the sky. */
function snowman({ k, hat, scarf, arms, tint = '#b5473c' }: Man, i: number): Block[] {
  const out: Block[] = [], add = (...b: Block[]) => out.push(...b), S = (x: number, z: number, y: number, top: number, hx: number, hz: number, c: string, more: Extra = {}) => box(x * k, z * k, y * k, top * k, hx * k, hz * k, c, { ...thin, ...more, ...(more.lean ? { lean: [more.lean[0] * k, more.lean[1] * k] } : {}) });
  add(round(0, 0, DEEP / 3, 0.35 * k, 1.35 * k, 0.95 * k, 10, SHADE), ...ball(0, 0, -0.1 * k, 1.02 * k), ...ball(0, 0, 1.45 * k, 0.76 * k, i % 2 ? SNOW : '#cfd8dd'), ...ball(0, -0.06 * k, 2.68 * k, 0.55 * k));
  const H = 3.2, hz = -0.06; // middle of the head
  for (const s of [-1, 1]) add(S(s * 0.2, hz + 0.43, H + 0.17, H + 0.36, 0.085, 0.06, COAL, { lean: [0, -0.09] }));
  add(S(0, hz + 0.44, H - 0.02, H + 0.36, 0.11, 0.17, CARROT, { lean: [0, 0.8], taper: [0.12, 0.12] }));
  for (let j = -2; j <= 2; j++) add(S(j * 0.12, hz + 0.53 - Math.abs(j) * 0.025, H - 0.17 + j * j * 0.035, H - 0.08 + j * j * 0.035, 0.045, 0.04, COAL));
  for (const y of [1.95, 2.3]) add(S(0, 0.74 - (y - 1.95) * 0.12, y, y + 0.14, 0.075, 0.07, COAL));
  // arms are branches
  const arm = (s: number, up: boolean) => { const [ex, ey, y0] = up ? [1.65, 3.35, 2.3] : [1.5, 2.25, 1.75]; add(...(up ? [S(s * 0.6, 0, y0, ey, 0.05, 0.05, FRAME, { lean: [s * (ex - 0.6), 0.15] }), S(s * ex, 0.15, ey - 0.08, ey + 0.38, 0.03, 0.03, FRAME, { lean: [s * 0.3, 0] }), S(s * ex, 0.15, ey - 0.08, ey + 0.45, 0.03, 0.03, FRAME, { lean: [-s * 0.08, 0.1] })] : [S(s * ex, 0.25, y0 - 0.6, ey, 0.05, 0.05, FRAME, { lean: [-s * 0.88, -0.2] }), S(s * (ex + 0.18), 0.35, y0 - 0.85, y0 - 0.5, 0.03, 0.03, FRAME, { lean: [-s * 0.2, -0.1] })])); };
  arm(-1, arms !== 'down'); arm(1, arms === 'up');
  if (scarf) add(round(0, -0.02 * k, 2.68 * k, 2.95 * k, 0.55 * k, 0.55 * k, 10, scarf, thin));
  // hats sit on the back of the head
  const h = (y: number, top: number, r: number, u: number, c: string, back = 0.16, lean = -0.12) => round(0, (hz - back) * k, (H + y) * k, (H + top) * k, r * k, u * k, 9, c, { ...thin, lean: [0, lean * k] });
  if (hat === 'bucket') add(h(0.34, 1.0, 0.36, 0.46, '#8d99a0'), h(0.96, 1.02, 0.48, 0.48, '#6f7a80', 0.28, 0));
  if (hat === 'brim') add(h(0.33, 0.41, 0.72, 0.68, '#4a3f3c'), h(0.4, 0.92, 0.42, 0.34, '#554845', 0.18), h(0.42, 0.55, 0.44, 0.42, scarf ?? tint, 0.18, -0.02));
  if (hat === 'cap') add(h(0.24, 0.46, 0.53, 0.5, '#f1ead9', 0.1, -0.03), h(0.44, 0.78, 0.47, 0.28, tint, 0.13), h(0.78, 0.95, 0.28, 0.1, tint, 0.25), h(0.9, 1.12, 0.13, 0.13, '#f1ead9', 0.32, 0));
  if (hat === 'twigs') for (let j = -2; j <= 2; j++) add(S(j * 0.13, hz - 0.12, H + 0.3, H + 0.95 - Math.abs(j) * 0.1, 0.03, 0.03, FRAME, { lean: [j * 0.14, -0.15] }));
  return out;
}
export function snowmen(): { blocks: Block[]; scarves: (Ribbon & { color: string })[] } {
  const blocks = MEN.flatMap((m, i) => put(snowman(m, i), m.x, m.z, m.turn));
  // a dog of snow, which looks up as well
  const dog: Block[] = [...ball(0, 0, -0.1, 0.62), ...ball(0, 0.55, 0.15, 0.5), ...ball(0, 0.75, 0.95, 0.4), ...ball(0, 1.1, 1.08, 0.2), ...[-1, 1].flatMap((s) => [box(s * 0.3, 0.62, 1.45, 1.9, 0.09, 0.05, FRAME, { ...thin, lean: [s * 0.16, -0.05], taper: [0.5, 1] }), box(s * 0.15, 1.07, 1.46, 1.58, 0.055, 0.06, COAL, thin), round(s * 0.3, 1.05, -0.4, 0.32, 0.22, 0.17, 7, SNOW)]), box(0, 1.26, 1.3, 1.44, 0.08, 0.08, COAL, thin), box(0, -0.6, 0.5, 1.25, 0.05, 0.05, FRAME, { ...thin, lean: [0.1, -0.4] })];
  blocks.push(...put(dog, 5.4, 4.4, -0.4));
  const scarves = MEN.flatMap((m) => (m.scarf ? [0, 1].map((j) => ({ x: m.x + (0.35 + j * 0.12) * m.k * cos(m.turn) - 0.4 * m.k * sin(m.turn), y: (2.86 - j * 0.12) * m.k, z: m.z - (0.4) * m.k * cos(m.turn), long: (1.9 - j * 0.5) * m.k, color: m.scarf! })) : []));
  return { blocks, scarves };
}

/* ---------- Ice spires ---------- */

/** Crystals of ice with cut points, deep blue at the foot and nearly white above, in a bank of snow. */
export function spires(): Block[] {
  const out: Block[] = [], TONES = [['#76b3d0', '#85bfd8', '#97cbdf', '#abd6e5', '#bfdfe9', '#cfe5ea'], ['#83bcd6', '#93c7dc', '#a5d2e3', '#b7dbe7', '#c6e1e9', '#d3e6ea'], ['#6caaca', '#7bb6d2', '#8dc3da', '#a1cfe0', '#b6dae6', '#c9e3ea']];
  const K = [0, 0.16, 0.32, 0.48, 0.62, 0.76, 1], WIDE = [1, 1.05, 1.08, 1.04, 0.97, 0.86, 0];
  const crystal = (x: number, z: number, h: number, r: number, lx: number, lz: number, i: number) => {
    const sides = 5 + (i % 2), turn = i * 1.3, c = TONES[i % 3];
    out.push(round(x - lx * 0.12, z - lz * 0.12, -h * 0.12 - 2, 0, r * 0.95, r, sides, c[0], { turn, lean: [lx * 0.12, lz * 0.12] }));
    c.forEach((color, j) => { const a = K[j], d = K[j + 1] - a; out.push(round(x + lx * a, z + lz * a, h * a, h * K[j + 1], r * WIDE[j], Math.max(0.04, r * WIDE[j + 1]), sides, color, { turn, lean: [lx * d, lz * d] })); });
  };
  ([[0, 0, 48, 5.6, 2, 1], [8, 4, 33, 4.4, 8, 4], [-8, 5, 38, 4.8, -8, 4], [-5, -8, 27, 4, -6, -8], [7, -7, 30, 4.2, 8, -7], [1, 9, 21, 3.4, 1, 9], [15, -1, 17, 2.8, 9, -1], [-14, -2, 19, 3, -10, -1]] as const).forEach(([x, z, h, r, lx, lz], i) => crystal(x, z, h, r, lx, lz, i));
  // small ones around the foot
  for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 11 + (i % 4) * 2.4, h = 4 + 4.5 * Math.abs(sin(i * 3.1)); crystal(cos(a) * q, sin(a) * q, h, 0.8 + h * 0.09, cos(a) * h * 0.45, sin(a) * h * 0.45, i + 3); }
  out.push(...drift(0, 0, 15, 14, 2.6), ...drift(9, 9, 7, 5, 2.2, 0.6, SHADE), ...drift(-11, -8, 7, 5, 2.4, 0.4), ...drift(-9, 11, 5, 4, 1.6, 0.2, SHADE));
  return out;
}
