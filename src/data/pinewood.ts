import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Extra } from './blocks';
import type { Fire, Light, Place, Ribbon, Smoke } from './landmarks';
import { SCALE } from './scale';

/** Landmarks of the Pine forest that are made of many pieces. */

const LAMP = '#ffcf73', IRON = '#3a3638';

/* ---------- Woodcutters' camp ---------- */

const LOGS = ['#8a6244', '#7d573c', '#936a4a'], CUT = '#dcb583', TURF = '#8b9a4c', STONE = '#8f8479', FRAME = '#5f4231';

/** A lying log: six sides, with pale cut ends. (x, z) is its middle, y its lowest point. */
function log(x: number, z: number, y: number, r: number, half: number, along: 'x' | 'z', color: string): Block[] {
  const at = (from: number, to: number, k: number, more: number, paint: string, extra: Extra) => {
    const wide = r * k, long = half + more;
    return box(x, z, y + r * from, y + r * to, along === 'x' ? long : wide, along === 'x' ? wide : long, paint, extra);
  };
  const open: Extra = { taper: along === 'x' ? [1, 1.8] : [1.8, 1] }, close: Extra = { taper: along === 'x' ? [1, 0.55] : [0.55, 1] };
  return [at(0, 1, 0.55, 0, color, open), at(1, 2, 1, 0, color, close), at(0.2, 1, 0.45, 0.05, CUT, { ...open, ...thin }), at(1, 1.8, 0.81, 0.05, CUT, { ...close, ...thin })];
}

/** Logs in a heap, each row one shorter than the one below. */
export const heap = (x: number, z: number, r: number, half: number, wide: number, rows: number, along: 'x' | 'z'): Block[] =>
  Array.from({ length: rows }, (_, j) => Array.from({ length: wide - j }, (_, i) => {
    const off = (i - (wide - j - 1) / 2) * r * 2, slip = sin(i * 5 + j * 3) * 0.35;
    return log(x + (along === 'x' ? slip : off), z + (along === 'x' ? off : slip), j * r * 1.72, r, half, along, LOGS[(i + j * 2) % 3]);
  })).flat(2);

/** Four walls of crossed logs, whose ends stick out this far at the corners. */
export const logWalls = ({ x, z, hx, hz }: { x: number; z: number; hx: number; hz: number }, rows: number, course: number, ends: number, colors: readonly string[]): Block[] =>
  Array.from({ length: rows }, (_, i) => [-1, 1].flatMap((s) => {
    const y = i * course, paint = colors[(i + (s > 0 ? 1 : 0)) % 3];
    return [box(x, z + s * hz, y, y + course - 0.07, hx + ends, 0.32, paint), box(x + s * hx, z, y + course / 2, y + course * 1.5 - 0.07, 0.32, hz + ends, paint)];
  })).flat();

/** A cabin of crossed logs under turf, stacked timber, a saw on its trestle and a fire. */
export function woodcutters(): Place {
  const blocks: Block[] = [], glow: Block[] = [], C = { x: -8, z: -5, hx: 5.6, hz: 4 }, course = 0.93, rows = 6, eaves = course * rows + 0.3;
  blocks.push(box(C.x, C.z, DEEP, 0.1, C.hx + 0.35, C.hz + 0.35, STONE, { rough: 0.03 }), box(C.x, C.z, 0, eaves, C.hx - 0.1, C.hz - 0.1, '#5a3f2e'));
  blocks.push(...logWalls(C, rows, course, 0.75, LOGS));
  // turf on boards, with gables of upright planks
  blocks.push(
    box(C.x, C.z, eaves - 0.1, eaves + 4.1, C.hx + 0.1, C.hz + 0.2, '#a87a55', { taper: [1, 0.04] }),
    ...[-1, 1].flatMap((s) => [
      box(C.x, C.z + s * (C.hz + 1.1), eaves - 0.75, eaves + 3.95, C.hx + 1, 0.2, FRAME, { lean: [0, -s * (C.hz + 1.1)] }),
      box(C.x, C.z + s * (C.hz + 1), eaves - 0.45, eaves + 4.35, C.hx + 0.85, 0.36, s > 0 ? TURF : '#7d8d45', { lean: [0, -s * (C.hz + 1)] }),
      box(C.x + s * (C.hx + 0.14), C.z, eaves + 1.1, eaves + 2.1, 0.08, 0.5, FRAME, thin),
    ]),
    box(C.x, C.z, eaves + 3.9, eaves + 4.55, C.hx + 0.9, 0.42, '#97a656'),
    box(C.x - 3, C.z - 1.6, eaves, eaves + 5.6, 0.75, 0.75, STONE, { rough: 0.05 }), box(C.x - 3, C.z - 1.6, eaves + 5.5, eaves + 5.9, 0.95, 0.95, '#756b62'),
  );
  const front = C.z + C.hz + 0.36;
  blocks.push(box(C.x + 1, front, 0, SCALE.door + 0.25, SCALE.doorHalf + 0.25, 0.1, FRAME, thin), box(C.x + 1, front + 0.08, 0, SCALE.door, SCALE.doorHalf, 0.1, '#b0743f', thin), box(C.x + 1, front + 0.7, -1.5, 0.12, 1.3, 0.6, STONE));
  for (const x of [C.x - 2.6, C.x + 4]) {
    blocks.push(box(x, front, 1.35, 3.55, 0.95, 0.1, FRAME, thin), box(x, front + 0.14, 1.55, 3.35, 0.06, 0.08, FRAME, thin));
    glow.push(box(x, front + 0.06, 1.55, 3.35, 0.75, 0.1, LAMP, thin));
  }
  // timber: one heap shows its cut ends to the front, a longer one lies behind
  blocks.push(...heap(8.5, -5.5, 0.85, 5.2, 4, 2, 'z'), ...heap(3.4, 13.2, 0.65, 3.6, 2, 2, 'x'));
  for (const s of [-1, 1]) for (const z of [-9, -2]) blocks.push(box(8.5 + s * 4.15, z, -2, 2.4, 0.17, 0.17, FRAME, thin));
  // firewood under the eaves
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) blocks.push(box(C.x + C.hx + 1.1, C.z - 1.6 + i * 1.5, j - (j ? 0 : 2), j + 0.92, 0.62, 0.68, (i + j) % 2 ? CUT : '#c79c6c', thin));
  // a trunk on two trestles, half sawn through
  const T = { x: 9.2, z: 6.5 };
  for (const s of [-1, 1]) for (const q of [-1, 1]) blocks.push(box(T.x + s * 2, T.z + q * 0.9, -1.5, 2.1, 0.13, 0.13, FRAME, { thin: true, lean: [0, -q * 1.5] }));
  blocks.push(...log(T.x, T.z, 1.25, 0.5, 3.9, 'x', LOGS[2]), box(T.x + 0.5, T.z, 1.75, 2.15, 0.03, 1.9, '#c9ced2', thin), ...[-1, 1].map((s) => box(T.x + 0.5, T.z + s * 1.85, 1.7, 2.75, 0.07, 0.07, FRAME, thin)));
  // chopping block with an axe
  blocks.push(round(-1.2, 5.2, -2, 0.95, 0.75, 0.7, 8, LOGS[1]), round(-1.2, 5.2, 0.95, 1, 0.64, 0.64, 8, CUT, thin), box(-1.05, 5.2, 0.98, 1.45, 0.34, 0.06, '#c9ced2', thin), box(-1.3, 5.2, 1.3, 2.5, 0.06, 0.06, '#c79c6c', { thin: true, lean: [-0.9, 0] }));
  // the fire, with logs to sit on
  const F = { x: -8.5, z: 8.5 };
  blocks.push(...ring(6, (a) => round(F.x + cos(a) * 1.25, F.z + sin(a) * 1.25, -1, 0.42, 0.38, 0.24, 5, STONE, { rough: 0.1 })), ...ring(5, (a) => box(F.x + cos(a) * 0.7, F.z + sin(a) * 0.7, 0, 1.1, 0.13, 0.13, '#4a3529', { thin: true, lean: [-cos(a) * 0.6, -sin(a) * 0.6] })));
  blocks.push(...log(F.x, F.z + 3.4, 0, 0.42, 2, 'x', LOGS[0]), ...log(F.x - 3.5, F.z, 0, 0.42, 1.8, 'z', LOGS[1]));
  // stumps, all around
  for (const [x, z, r] of [[-18, 6, 0.65], [-3, 17.5, 0.62], [18, 7, 0.65], [2.5, -16.5, 0.6], [-19, -8, 0.6]] as const)
    blocks.push(round(x, z, -2, 0.75, r * 1.35, r, 7, LOGS[1], thin), round(x, z, 0.74, 0.8, r * 0.88, r * 0.88, 7, CUT, thin));
  return { blocks, glow, fires: [{ x: F.x, y: 0.1, z: F.z, kind: 'campfire' }], lights: [{ x: C.x, y: 2.5, z: front, r: 7 }], smoke: [{ x: C.x - 3, y: eaves + 5.9, z: C.z - 1.6, color: '#eceef2' }] };
}

/* ---------- Stave church ---------- */

const TAR = '#6a4531', POST = '#4d3225', SHINGLES = ['#7a4d36', '#8a5a3f'], GOLD = '#e0ac48', DIM = '#33241d';

/** A dragon's neck and head at the end of a ridge. s is the way it looks along z. */
export const dragon = (z: number, y: number, s: number, k: number): Block[] => [
  ...limb([[0, y - 0.7 * k, z - s * 0.8 * k, 0.32 * k], [0, y + 0.9 * k, z + s * 0.9 * k, 0.3 * k], [0, y + 2.4 * k, z + s * 1 * k, 0.24 * k]], 5, POST, thin),
  box(0, z + s * 1.5 * k, y + 2.1 * k, y + 2.75 * k, 0.24 * k, 0.85 * k, POST, { thin: true, taper: [0.6, 0.8] }), box(0, z + s * 0.6 * k, y + 2.6 * k, y + 3.4 * k, 0.1 * k, 0.3 * k, GOLD, { thin: true, taper: [0.4, 0.3], lean: [0, -s * 0.5 * k] }),
];

/** Dark wood under steep roofs, one above another, with dragons on the ridges. Its front looks along z. */
export function staveChurch(): Place {
  const blocks: Block[] = [], glow: Block[] = [], lights: Light[] = [];
  const roof = (z: number, y: number, top: number, hx: number, hz: number, ux: number, uz: number) => box(0, z, y, top, hx, hz, SHINGLES[0], { taper: [ux / hx, uz / hz], bands: SHINGLES });
  blocks.push(
    box(0, 0, DEEP, 0.6, 8.3, 10.8, STONE, { rough: 0.02 }),
    // the open walk around it, and the first two roofs
    box(0, 0, 0.6, 4.3, 6.9, 9.4, DIM), roof(0, 4.1, 7.6, 9.2, 11.7, 6, 8.4), box(0, 0, 7.3, 10.4, 5.8, 8.2, TAR), roof(0, 10.1, 13.6, 7.1, 9.5, 4.2, 6.6),
    // the nave rises through them
    box(0, 0, 13.3, 16.6, 4, 6.4, TAR), box(0, 0, 16.4, 24.6, 3.9, 6.5, TAR, { taper: [0.03, 1] }), roof(0, 16.2, 25.4, 5.1, 7.4, 0.12, 7.4),
    // the turret
    box(0, 0, 22.2, 27.2, 1.9, 1.9, TAR), roof(0, 26.9, 30, 2.9, 2.9, 1.1, 1.1), box(0, 0, 29.7, 31.9, 1.1, 1.1, TAR), roof(0, 31.6, 38.2, 1.9, 1.9, 0.06, 0.06),
    box(0, 0, 38, 40.4, 0.07, 0.07, IRON, thin), box(0.55, 0, 39.3, 40.1, 0.55, 0.05, GOLD, thin),
    // the round end behind the altar
    round(0, -12, DEEP, 0.6, 4, 4, 9, STONE), round(0, -12, 0.6, 6, 3.4, 3.4, 9, TAR), round(0, -12, 5.8, 10.6, 4.5, 1.2, 9, SHINGLES[0], { bands: SHINGLES }), round(0, -12, 10.4, 12, 1.1, 1.1, 9, TAR), round(0, -12, 11.8, 16, 1.7, 0.05, 9, SHINGLES[1]),
  );
  // posts and a low wall along the walk
  const X = 8, Z = 10.5, side = (x: number, z: number, along: 'x' | 'z', half: number) => blocks.push(
    box(x, z, 0.6, 0.6 + SCALE.rail, along === 'x' ? half : 0.12, along === 'x' ? 0.12 : half, TAR), box(x, z, 3.5, 4.3, along === 'x' ? half : 0.16, along === 'x' ? 0.16 : half, TAR));
  for (const s of [-1, 1]) {
    side(s * X, 0, 'z', Z);
    side(0, -Z, 'x', X);
    side(s * 5, Z, 'x', 3);
    for (let i = 0; i <= 10; i++) blocks.push(box(s * X, -Z + i * 2.1, 0.6, 4.2, 0.2, 0.2, POST, thin));
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) blocks.push(box(s * (2 + i * 2), q * Z, 0.6, 4.2, 0.2, 0.2, POST, thin));
    // corner posts of the upper walls
    for (const q of [-1, 1]) blocks.push(box(s * 5.8, q * 8.2, 7.3, 10.4, 0.25, 0.25, POST, thin), box(s * 4, q * 6.4, 13.3, 16.6, 0.22, 0.22, POST, thin));
    // small windows high up
    for (const z of [-4.8, -1.6, 1.6, 4.8]) {
      blocks.push(box(s * 5.8, z, 8, 9.8, 0.1, 0.62, POST, thin));
      glow.push(box(s * 5.88, z, 8.2, 9.6, 0.1, 0.42, LAMP, thin));
    }
    glow.push(box(0, s * 6.5, 17.8, 19.5, 0.5, 0.12, LAMP, thin), box(0, s * 1.92, 24.9, 26.4, 0.42, 0.1, LAMP, thin), box(s * 1.92, 0, 24.9, 26.4, 0.1, 0.42, LAMP, thin));
    blocks.push(...dragon(s * 7.4, 25, s, 1));
  }
  // the porch: steps, a carved golden frame around the door, a gable of its own
  blocks.push(
    box(0, 11.9, DEEP, 0.6, 2.4, 1.9, STONE), box(0, 14.1, DEEP, 0.3, 2, 0.5, STONE),
    ...[-1, 1].flatMap((s) => [box(s * 2, 13.3, 0.6, 4.4, 0.24, 0.24, POST), box(s * 1.15, 9.48, 0.6, 4, 0.28, 0.1, GOLD, thin)]),
    box(0, 9.48, 3.65, 4.1, 1.4, 0.1, GOLD, thin), box(0, 9.5, 0.6, 0.6 + SCALE.door, SCALE.doorHalf, 0.12, '#a5562f', thin),
    box(0, 11.3, 4.3, 7.6, 2.3, 2.3, TAR, { taper: [0.04, 1] }), box(0, 11.2, 4.1, 8.2, 3, 3, SHINGLES[1], { taper: [0.05, 1], bands: SHINGLES }), box(0, 14.25, 4.4, 7.2, 1.75, 0.08, GOLD, { thin: true, taper: [0.05, 1] }),
    ...dragon(14.1, 7.9, 1, 0.62),
  );
  // two lanterns by the steps
  for (const s of [-1, 1]) {
    blocks.push(box(s * 3.2, 14.6, -2, 2.4, 0.1, 0.1, IRON, thin));
    glow.push(round(s * 3.2, 14.6, 2.4, 3, 0.22, 0.26, 5, LAMP, thin));
    lights.push({ x: s * 3.2, y: 2.7, z: 14.6, r: 5 });
  }
  lights.push({ x: 0, y: 9, z: 0, r: 13 });
  // a wall of field stones with a gap in front, and old crosses
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) / 22) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.2) continue;
    blocks.push(box(cos(a) * 20, sin(a) * 20, DEEP, 1.25 + (i % 3) * 0.12, 0.55, 2.75, i % 2 ? STONE : '#a39688', { turn: -a, rough: 0.04 }));
  }
  for (const [x, z, k] of [[-12.5, 6, 1], [-13.5, 1.5, 0.85], [-12, -4, 1.05], [13, 4.5, 0.9], [12.6, -1.5, 1], [13.6, -6.5, 0.8]] as const)
    blocks.push(box(x, z, -2, 2 * k, 0.17, 0.12, '#a39688', { ...thin, lean: [0.1, 0] }), box(x + 0.08, z, 1.2 * k, 1.55 * k, 0.62 * k, 0.12, '#a39688', thin));
  return { blocks, glow, lights, smoke: [] };
}

/* ---------- Sleeping giant ---------- */

const ROCK = '#8f8a84', LIGHT = '#a39d94', SHADE = '#7a7570', MOSS = '#74883f', DEEPMOSS = '#5f7638', NEEDLES = ['#2f5a48', '#386650', '#2b5242'];

/** Where he breathes out. */
const NOSTRILS = { x: -50.6, y: 24.5 };

/** Lies on his back with one knee up, his head towards -x. Moss is his beard and blanket, and spruces grow on him. */
export function sleepingGiant(): Place {
  const blocks: Block[] = [], rock: Extra = { rough: 0.06 }, SUNK = 4;
  /** A rounded hill of stone, with moss on top if asked. */
  const mound = (x: number, z: number, r: number, top: number, color: string, moss?: string) => blocks.push(
    round(x, z, DEEP, top * 0.5, r * 1.22, r * 0.98, 10, color, rock), round(x, z, top * 0.5, top * 0.8, r * 0.98, r * 0.8, 10, color, rock), round(x, z, top * 0.76, top * 0.94, r * (moss ? 0.92 : 0.82), r * 0.58, 10, moss ?? color, rock), round(x, z, top * 0.94, top, r * 0.58, r * 0.22, 10, moss ?? color, rock));
  /** The same, but long: a lying limb from one place to another, thinner towards its end if asked. Round across, and widest where it leaves the ground. */
  const bar = (x0: number, z0: number, x1: number, z1: number, r: number, low: number, top: number, color: string, moss?: string, end = 1) => {
    const turn = -Math.atan2(z1 - z0, x1 - x0), base = Math.max(low, 0), parts = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / (r * 1.7)));
    const height = (k: number) => base + (top - base) * k;
    for (let i = 0; i < parts; i++) {
      const k = (i + 0.5) / parts, size = 1 + (end - 1) * k + (parts > 1 ? sin(i * 2.6 + r) * 0.035 : 0), x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, half = Math.hypot(x1 - x0, z1 - z0) / parts / 2 + 0.5;
      const layer = (from: number, to: number, wide: number, upper: number, paint: string, long = 1) =>
        blocks.push(box(x, z, from, to, half * long, r * wide * size, paint, { turn, rough: r > 3 ? 0.035 : 0, taper: [long < 1 ? 0.85 : 0.98, upper / wide] }));
      layer(low, height(0.45 * size), 1.3, 0.98, color);
      layer(height(0.45 * size), height(0.8 * size), 0.98, 0.7, color);
      layer(height(0.8 * size), height(size), moss ? 0.78 : 0.7, 0.28, moss ?? color);
    }
  };
  /** A narrow spruce on his body. */
  const spruce = (x: number, z: number, y: number, tall: number, i: number) => blocks.push(
    round(x, z, y - 3, y + tall * 0.5, 0.34, 0.2, 5, '#6a5040'),
    ...[[0.12, 0.52, 0.21, 0.09], [0.36, 0.76, 0.165, 0.06], [0.6, 1, 0.115, 0.004]].map(([a, b, w, u], j) => round(x, z, y + tall * a, y + tall * b, tall * w, tall * u, 7, NEEDLES[(i + j) % 3], { thin: true, turn: j })),
  );

  // head: a broad skull, with the face looking up
  mound(-69, 0, 13, 17, SHADE, DEEPMOSS);
  const smooth: Extra = { rough: 0.015 }, DARK = '#45413f';
  blocks.push(round(-57, 0, DEEP, 9, 17, 14.4, 12, ROCK, smooth), round(-57, 0, 9, 16, 14.4, 12.6, 12, ROCK, smooth), round(-57, 0, 16, 19.4, 12.6, 9.6, 12, LIGHT, smooth));
  for (const s of [-1, 1]) {
    blocks.push(
      box(-62.8, s * 4.9, 18.6, 21.9, 1.8, 4.7, ROCK, { taper: [0.5, 0.86], turn: s * 0.2 }), box(-63, s * 4.9, 21.2, 22.6, 1.3, 4.5, DEEPMOSS, { taper: [0.5, 0.86], turn: s * 0.2 }), // brows
      round(-57.8, s * 5.1, 18.8, 20.9, 3, 1.5, 10, '#b3ada4'), box(-56, s * 5.1, 19.2, 20.5, 0.45, 2.7, DARK, { turn: -s * 0.14, taper: [0.7, 0.9] }), // closed eyes
      round(-50.6, s * 6.4, 17.4, 20.3, 3.7, 1.8, 9, '#a88d80'), // cheeks
      round(-57.5, s * 14.6, 4, 12, 2.6, 3, 8, ROCK, smooth), // ears
      box(-46.6, s * 3.9, 17.6, 21.9, 1.5, 4.2, MOSS, { rough: 0.03, taper: [0.5, 0.75], turn: s * 0.35 }), // moustache
    );
  }
  blocks.push(
    box(-54.9, 0, 18.4, 25.8, 6, 2.6, '#b3ada4', { taper: [0.3, 0.5], lean: [3, 0] }), ...[-1, 1].map((s) => round(-50.6, s * 2.1, 18.4, 22.4, 1.9, 1.1, 8, '#b3ada4')), // nose
    box(-44, 0, 16.5, 20.4, 0.9, 2.8, '#b07f70', { taper: [0.6, 0.85] }), // lip
  );
  // the beard runs down to the chest
  for (const [x, z, r, top] of [[-40, 0, 7.5, 21.5], [-41, 8, 5.5, 17], [-41, -8, 5.5, 17], [-33, 4, 6.5, 24], [-33.5, -4.5, 6.5, 23.4], [-27, 0, 6, 27.5]] as const) mound(x, z, r, top, MOSS, r > 6.2 ? '#82954a' : MOSS);
  // trunk
  for (const s of [-1, 1]) {
    mound(-21, s * 9.5, 15.5, 26.5, ROCK, MOSS);
    mound(-28, s * 21.5, 10.5, 19.5, ROCK, DEEPMOSS);
    mound(-42, s * 11, 9, 12, SHADE);
  }
  mound(-2, 0, 18, 23, ROCK, MOSS);
  mound(16, 0, 16.5, 18.5, SHADE, DEEPMOSS);
  // one arm rests beside him, the other hand on his belly
  bar(-29, 24, -5, 32, 7, DEEP, 15, ROCK, DEEPMOSS, 0.84);
  mound(-4, 32, 6.4, 12.4, LIGHT);
  bar(-3, 32, 18, 26, 5.8, DEEP, 11.5, ROCK, undefined, 0.74);
  mound(20, 25, 5.6, 9, LIGHT);
  for (let i = 0; i < 4; i++) bar(22, 21.4 + i * 2.6, 30 - Math.abs(i - 1.3), 21 + i * 2.8, 1.25, DEEP, 5 - i * 0.35, i % 2 ? LIGHT : ROCK);
  bar(-28, -25, -9, -31, 7, DEEP, 16, ROCK, DEEPMOSS, 0.9);
  mound(-7, -31, 7, 17, LIGHT);
  blocks.push(...limb([[-7, 2, -30, 6.4], [-6, 14, -24, 5.8], [-3, 24, -9, 4.2]], 9, ROCK, rock));
  blocks.push(round(-2.2, -4.5, 17, 27.6, 5.6, 4, 9, LIGHT, rock));
  for (let i = 0; i < 4; i++) bar(-6.2 + i * 2.7, -2, -6.4 + i * 3.1, 7 - Math.abs(i - 1.4) * 0.9, 1.25, 18, 26 - i * 0.3, i % 2 ? LIGHT : ROCK);
  // one leg lies, the other stands with its knee up
  bar(18, 11, 47, 17, 10.2, DEEP, 17.5, ROCK, DEEPMOSS, 0.84);
  mound(48.5, 17.5, 8.6, 16, LIGHT);
  bar(50, 17.5, 80, 17, 8, DEEP, 13.5, ROCK, MOSS, 0.7);
  blocks.push(box(82.5, 17.5, DEEP, 19, 4.6, 5.6, LIGHT, { rough: 0.04, taper: [0.72, 0.95] }));
  for (let i = 0; i < 5; i++) blocks.push(round(82.5 - i * 0.15, 22.4 - i * 2.5, 17, 23 - i * 0.75, 1.55 - i * 0.12, 0.9, 7, i % 2 ? ROCK : LIGHT));
  blocks.push(
    ...limb([[20, DEEP, -11, 11], [24, 8, -11.5, 10.5], [35, 25, -12.5, 8.8], [44, 38, -13, 7.6]], 9, ROCK, rock), ...limb([[62, DEEP, -13.5, 7.6], [60.5, 6, -13.5, 7.4], [54, 24, -13.2, 7.4], [46.5, 38, -13, 7]], 9, LIGHT, rock),
    round(45, -13, 36.5, 43, 8.3, 5.4, 9, LIGHT, rock), round(45, -13, 42.6, 44.6, 5.9, 2.6, 9, MOSS, rock),
  );
  bar(58, -13.5, 77, -14, 5.6, DEEP, 7, LIGHT);
  for (let i = 0; i < 5; i++) blocks.push(round(78, -18.4 + i * 2.3, DEEP, 5.4 - Math.abs(i - 3) * 0.5, 1.7, 1.2, 7, i % 2 ? ROCK : LIGHT));
  // what grows on him
  ([[-23, 11, 25.6, 12.5], [-17, 14, 24, 9.5], [-24, -11, 25.6, 11], [-16.5, -8, 25.4, 13], [-20, 2, 23, 10], [6, 6, 21, 11], [9, -3, 19.5, 8.5], [18, 4, 17.6, 12], [21, -2, 17, 9], [-30, 24, 18.4, 10.5], [-26, 27, 17.5, 7.5], [-31, -24, 18.4, 9],
    [-72, 5, 16.4, 12], [-75, -3, 15.5, 9.5], [-69, -7, 16.3, 11], [-68, 9, 15, 8], [28, 12, 16, 9.5], [35, 15.5, 15.2, 11.5], [62, 17.5, 11, 9], [69, 16.5, 10, 7.5], [44, -13, 44, 8.5]] as const).forEach(([x, z, y, tall], i) => spruce(x, z, y, tall, i));
  // he has sunk into the ground a little
  return { blocks: blocks.map((b) => ({ ...b, y: b.y - SUNK, top: b.top - SUNK })), glow: [], lights: [], smoke: [{ x: NOSTRILS.x, y: NOSTRILS.y - SUNK, z: 0, color: '#f6f8fa' }] };
}

/* ---------- Lookout tower ---------- */

const PALE = '#dcbc8c', HONEY = '#c49d6a', TIE = '#ad895c', SLIT = '#2f2a28', CLOTH = '#a8392c', BASKET = '#3d3a3b';

/** A thin panel at distance `out` from the middle, on the side q quarters from the front, `along` it. */
const onSide = (q: number, out: number, along: number, y: number, tall: number, half: number, color: string, deep: number, more: Extra = thin) => {
  const c = cos((q * Math.PI) / 2), s = sin((q * Math.PI) / 2);
  return box(s * out + c * along, c * out - s * along, y, y + tall, q % 2 ? deep : half, q % 2 ? half : deep, color, more);
};

/** A border watchtower of pale timber: a guard's cabin high up on an open frame, and a beacon on the deck above it (look approved by the user). */
export function watchtower(): { blocks: Block[]; fires: Fire[]; smoke: Smoke[]; ribbons: Ribbon[] } {
  const blocks: Block[] = [], deck = 30, top = deck + 4.6, low = 5.5, high = 3.6, out = 5.2, cabin = 3.1, rim = 4.3;
  const at = (y: number) => low - ((low - high) * y) / deck;
  for (const x of [-1, 1]) for (const z of [-1, 1]) blocks.push(box(x * low, z * low, DEEP, 0.7, 0.8, 0.8, STONE, { rough: 0.04 }),
    box(x * low, z * low, 0.6, deck, 0.34, 0.34, HONEY, { lean: [-x * (low - high), -z * (low - high)] }));
  // braces cross on every side, in two storeys
  for (let q = 0; q < 4; q++) {
    const c = cos((q * Math.PI) / 2), n = sin((q * Math.PI) / 2), spot = (o: number, along: number) => [n * o + c * along, c * o - n * along] as const;
    for (const [from, to] of [[0.8, deck / 2], [deck / 2, deck - 0.3]]) for (const s of [-1, 1]) {
      const [x, z] = spot(at(from), -s * at(from)), [u, v] = spot(at(to), s * at(to));
      blocks.push(box(x, z, from, to, 0.14, 0.14, TIE, { thin: true, lean: [u - x, v - z] }));
    }
    blocks.push(onSide(q, at(deck / 2), 0, deck / 2 - 0.2, 0.4, at(deck / 2) + 0.3, PALE, 0.2));
  }
  // the guard's floor with its railing and round shields, and the cabin
  blocks.push(box(0, 0, deck, deck + 0.35, out, out, PALE), box(0, 0, deck + 0.35, top, cabin, cabin, PALE));
  for (let q = 0; q < 4; q++) {
    blocks.push(onSide(q, out - 0.12, 0, deck + 1.35, 0.2, out, TIE, 0.14), onSide(q, cabin, -cabin, deck + 0.35, top - deck - 0.35, 0.18, TIE, 0.18));
    if (q) blocks.push(onSide(q, cabin, 0, deck + 1.5, 1.7, 0.5, SLIT, 0.12));
    if (q !== 2) for (const u of [-2.6, 2.6]) blocks.push(onSide(q, out + 0.06, u, deck + 0.45, 1.2, 0.65, CLOTH, 0.08, { thin: true, taper: [0.75, 0.75] }));
  }
  blocks.push(onSide(0, cabin, 0, deck + 0.35, SCALE.door, SCALE.doorHalf, '#6b4a35', 0.18));
  // the beacon's deck, with pointed planks around it
  blocks.push(box(0, 0, top, top + 0.4, rim, rim, HONEY));
  for (let q = 0; q < 4; q++) {
    blocks.push(onSide(q, rim - 0.15, 0, top + 0.4, 0.8, rim, PALE, 0.15, {}));
    for (const u of [-2.4, 2.4]) blocks.push(onSide(q, rim - 0.15, u, top + 1.2, 0.9, 1, PALE, 0.15, { taper: q % 2 ? [1, 0.1] : [0.1, 1] }));
  }
  // a ladder up the front
  const rise = deck - 0.2, foot = at(0) + 1.2, head = at(rise) + 0.3;
  for (const x of [-0.8, 0.8]) blocks.push(box(x, foot, 0, rise, 0.12, 0.12, TIE, { thin: true, lean: [0, head - foot] }));
  for (let i = 1; i < 12; i++) { const y = (rise * i) / 12; blocks.push(box(0, foot + ((head - foot) * i) / 12, y, y + 0.14, 0.8, 0.1, PALE, thin)); }
  // an iron basket of logs on a foot, and a pole with two pennants
  const y = top + 0.4, mast = 45;
  blocks.push(round(0, 0, y, y + 1.1, 0.5, 0.35, 6, BASKET), round(0, 0, y + 1.1, y + 2.1, 0.9, 1.7, 8, BASKET),
    ...ring(3, (a) => box(0, 0, y + 2, y + 2.4, 1.6, 0.22, '#6b4a35', { turn: a / 2, thin: true })),
    box(-3.8, -3.8, y, mast, 0.14, 0.14, FRAME, thin));
  return {
    blocks,
    fires: [{ x: 0, y: y + 2.2, z: 0, kind: 'bowl' }],
    smoke: [{ x: 0, y: y + 6, z: 0, color: '#8f8a86' }],
    ribbons: [{ x: -3.8, y: mast - 0.1, z: -3.8, long: 6, color: CLOTH }, { x: -3.8, y: mast - 0.6, z: -3.8, long: 4.5, color: CLOTH }],
  };
}
