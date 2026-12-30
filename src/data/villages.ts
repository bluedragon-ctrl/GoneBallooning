import { box, cos, DEEP, ring, round, sin, thin, type Block } from './blocks';
import { SCALE } from './scale';
import { BEAM, chimney, cottage, DARKWOOD, door, EMBERS, foot, frame, NEXT_TO, OLD, pane, panel, PLANK, roof, SHINGLES, start, STONE, STRAW, WOOD, type Building, type Look } from './timber';

/*
 * Villages: where they lie, how large they are, and what they are built from (looks approved by the user). A new building is
 * a function here and a line in BUILDINGS. How they are laid out is in src/sim/villagePlan.ts, where they lie in
 * src/sim/villages.ts, how they are drawn in src/render/villageView.ts; fruit trees and crops are plants (plants.ts).
 */

export const VILLAGE = {
  /** At most one in a map cell of this size, metres. */
  cell: 3000,
  /** Share of the cell on each side where none lies, so that two are never close to each other. */
  edge: 0.15,
  /** Places tried in each cell, and plans tried on those that suit. */
  tries: 150,
  plans: 4,
  /** Nothing of a village lies farther than this from its middle. */
  reach: 165,
  /** Metres from its middle to the next landmark, and to the starting place. */
  apart: 300,
  fromStart: 330,
  /** The ground around the middle lies at least this high, and the lowest corner of whatever is built. */
  lowest: 2.5,
  dry: 1.8,
  /** Wild herds keep out of the part this close to the middle. */
  core: 48,
};

/** The day of a village, in hours; past 24 is after midnight. Each house has times of its own between the two numbers. Worked out in src/sim/villageLife.ts. */
export const VILLAGE_DAY = {
  /** The first one up in each house, and when it is light enough without a lamp. */
  rise: [4.8, 6.2],
  bright: [6.3, 6.8],
  /** The baker is up long before. */
  baker: [2.8, 13],
  smith: [7, 18.6],
  /** Windows are lit, and the last one of each house goes out. The others go out up to so many hours before it. */
  dusk: [18.7, 20],
  bed: [21.2, 23.6],
  before: 1.9,
  /** One house in each village stays up this long. */
  late: 25.4,
  /** Share of the windows with a lamp behind them. */
  lamps: 0.8,
  /** Fires in the hearth: how long in the morning; at noon in some houses; and in others in the evening from then on until bed. */
  morning: [1.6, 3],
  noon: { from: [11, 12], long: 1.4, share: 0.45 },
  supper: { from: [17.2, 18.6], share: 0.55 },
  /** Hours in which a lamp and the smoke of a fire come and go. */
  lights: 0.03,
  fires: 0.5,
} as const;

/** Bells in the towers. Each village keeps one of them, at a pitch of its own. Hours and bells approved by the user. */
export const BELLS = {
  /** every = seconds between two strokes. */
  kinds: [{ stroke: 'bellSmall', ring: 'ringSmall', every: 1.5 }, { stroke: 'bellMiddle', ring: 'ringMiddle', every: 1.8 }, { stroke: 'bellDeep', ring: 'ringDeep', every: 2.1 }],
  /** How much higher or lower than its kind a bell can be. */
  pitch: [0.93, 1.07],
  /** It strikes only at these hours, as often as a clock with twelve hours says. */
  strikes: [6, 9, 12, 15, 18],
  /** It rings once in the evening. */
  evening: 18.5,
  /** Two bells, on one day in so many, after the strokes of noon. */
  pair: { hour: 12.7, days: 7 },
  reach: 900,
  /** Metres of a bell above the foot of its tower. */
  height: 20.5,
} as const;

/** Smoke of a village: its colour, how thick it is, and how high it rises, both as shares of that of landmarks. One fire in each village never goes out and rises to the full height, so that a village in the woods can be found. */
export const HEARTH = { color: '#ece6de', thick: 1.15, tall: 0.4 };

export type Crop = 'wheat' | 'green' | 'ploughed' | 'cabbage' | 'stubble';
export type Extra = 'tower' | 'barn' | 'smithy' | 'bakehouse' | 'stalls' | 'oak';
type Range = readonly [least: number, most: number];

export interface VillageKind {
  /** Around a green, along a road with a paved square, or scattered over a slope. */
  layout: 'green' | 'road' | 'slope';
  /** Share of the map cells that may have one of this kind, if there is a place for it. */
  share: number;
  houses: Range;
  fields: Range;
  orchards: Range;
  woodpiles: Range;
  haystacks: Range;
  /** How likely each of these is. */
  extras: Partial<Record<Extra, number>>;
  /** Radius of its clearing in the woods; 0 on open land. */
  clearing: number;
  /** Most height difference within 70 m of the middle. */
  steep: number;
}

/** By large biome. In the woods always with a bell tower, the only thing that shows above the trees. */
export const VILLAGES: Readonly<Record<string, VillageKind | undefined>> = {
  'Meadow': { layout: 'green', share: 1, houses: [11, 14], fields: [4, 6], orchards: [1, 2], woodpiles: [1, 3], haystacks: [2, 4], extras: { tower: 0.5, barn: 0.85, bakehouse: 0.6, stalls: 0.75, oak: 0.85, smithy: 0.25 }, clearing: 0, steep: 12 },
  'Wild wood': { layout: 'road', share: 0.45, houses: [10, 12], fields: [1, 3], orchards: [1, 1], woodpiles: [4, 7], haystacks: [1, 2], extras: { tower: 1, smithy: 0.8, stalls: 0.6 }, clearing: 100, steep: 12 },
  'Pine forest': { layout: 'slope', share: 0.45, houses: [10, 11], fields: [0, 2], orchards: [0, 0], woodpiles: [5, 8], haystacks: [0, 1], extras: { tower: 1, barn: 0.8 }, clearing: 84, steep: 18 },
};

/** Colours of the furrows of each crop. */
export const FURROWS: Readonly<Record<Crop, readonly string[]>> = { wheat: ['#cdaa4e', '#bd9a42'], green: ['#7da345', '#6b9040'], ploughed: ['#8a6a4c', '#7a5c42'], cabbage: ['#8b7350', '#79a05a'], stubble: ['#d8c078', '#cbb168'] };
export const DIRT = '#b89a6c', PAVED = ['#b7a488', '#ad9a80'], WICKER = ['#8a6248', '#8c7050'];
/** Cloth of the market stalls. */
export const STALLS = ['#9c4a3a', '#566f8c', '#b08a44'];

/* ---------- Houses, besides the cottage in timber.ts ---------- */

/** People and cattle under one long roof. */
function longhouse({ wall, roof: cover }: Look): Building {
  const b = start(9.6, 5, [-2.4, 5.3]), top = SCALE.eaves;
  foot(b, 0, 0, 8.4, 3.9);
  b.blocks.push(box(-2.4, 0, 0.9, top, 6, 3.9, wall), box(6, 0, 0.9, top, 2.5, 3.85, PLANK));
  const ridge = roof(b, 0, 0, top, 8.4, 3.9, cover, PLANK);
  frame(b, 3.9, 'front', [-8.2, -5.2, -1.2, 3.5], 0.9, top - 0.2); frame(b, -3.9, 'back', [-8.2, -4.4, -0.6, 3.5], 0.9, top - 0.2);
  b.blocks.push(panel(6, 3.85, 0, 3.7, 1.5, 'front', BEAM, 0.14), panel(6, 3.85, 0, 3.4, 1.25, 'front', DARKWOOD, 0.2));
  chimney(b, -9, -0.8, ridge + 0.9);
  door(b, -2.9, 3.9); pane(b, -6.6, 3.9, 2, 'front'); pane(b, 1.2, 3.9, 2, 'front'); pane(b, -2.5, -3.9, 2, 'back');
  return b;
}

/** A hall with a taller wing across it, whose upper floor juts out over the yard. */
function corner({ wall, roof: cover }: Look): Building {
  const b = start(7.4, 7, [-2.6, 2.9]), top = SCALE.eaves, up = 4.1, high = 7.4;
  foot(b, -1.2, -2.4, 5.6, 3.4); b.blocks.push(box(-1.2, -2.4, 0.9, top, 5.6, 3.4, wall));
  const ridge = roof(b, -1.2, -2.4, top, 5.6, 3.4, cover, wall);
  b.blocks.push(box(3.6, 0, DEEP, up, 3, 5, STONE, { rough: 0.01 }), box(3.6, 0.3, up, high, 3.3, 5.6, wall));
  roof(b, 3.6, 0.3, high, 3.3, 5.6, cover, wall, 'z');
  frame(b, 5.9, 'front', [0.45, 3.6, 6.75], up, high - 0.1); frame(b, 6.9, 'right', [-5.1, -1.6, 2.2, 5.7], up, high - 0.1); frame(b, 1, 'front', [-6.6, -4, 0.2], 0.9, top - 0.2, false); frame(b, -5.8, 'back', [-6.6, -3, 0.2], 0.9, top - 0.2);
  chimney(b, -6.9, -2.8, ridge + 0.9);
  door(b, -2.6, 1); pane(b, -5.3, 1, 2, 'front', 0.5); pane(b, 2.05, 5.9, 5, 'front', 0.5); pane(b, 5.15, 5.9, 5, 'front', 0.5); pane(b, 3.6, 5, 1.5, 'front', 0.45); pane(b, 6.9, 0.3, 5, 'right');
  return b;
}

/** Narrow and high, its gable to the front: stone below, and each floor wider than the one under it. */
function townHouse({ wall, roof: cover }: Look): Building {
  const b = start(5, 5.9, [-1.3, 6]), low = 4.2, top = 8;
  b.blocks.push(box(0, 0, DEEP, low, 3.6, 4.6, STONE, { rough: 0.01 }), box(0, 0.1, low, top, 4.05, 5.15, wall));
  const ridge = roof(b, 0, 0.35, top, 4.05, 5.4, cover, wall, 'z', 1.5);
  frame(b, 5.25, 'front', [-3.9, -1.3, 1.3, 3.9], low, top - 0.1); frame(b, -5.05, 'back', [-3.9, 0, 3.9], low, top - 0.1);
  for (const s of [-1, 1]) frame(b, s * 4.05, s < 0 ? 'left' : 'right', [-4.9, 0, 5.1], low, top - 0.1);
  for (const x of [-3.3, 3.3]) b.blocks.push(box(x, 4.7, 3, low, 0.18, 0.18, BEAM, { thin: true, lean: [0, 0.5] })); // brackets
  chimney(b, 4.2, -2.2, ridge + 0.6);
  door(b, -1.3, 4.6); pane(b, 1.9, 4.6, 1.7, 'front', 0.5); pane(b, 0, 5.25, 5.4, 'front', 0.8); pane(b, 0, -5.05, 5.4, 'back', 0.5); pane(b, -4.05, 2.4, 5.4, 'left', 0.5); pane(b, 4.05, 2.4, 5.4, 'right', 0.5);
  return b;
}

/* ---------- Buildings some villages have ---------- */

/** Seen above the trees, about 30 m high: old walls with buttresses, a wooden belfry and a steep cap. It carries no signs. */
function bellTower(): Building {
  const b = start(5, 5, [0, 5.4]);
  b.blocks.push(
    box(0, 0, DEEP, 17, 3.5, 3.5, STONE, { taper: [0.9, 0.9], bands: [STONE, '#9e9184', '#b0a294'] }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 3.25, z * 3.25, DEEP, 8.6, 0.95, 0.95, OLD, { taper: [0.55, 0.55], lean: [-x * 0.35, -z * 0.35] }))),
    box(0, 0, 17, 17.5, 3.95, 3.95, BEAM), box(0, 0, 17.5, 18.8, 3.75, 3.75, PLANK),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 3.45, z * 3.45, 18.8, 22.2, 0.3, 0.3, BEAM))),
    ...[-1, 1].flatMap((s) => [-1, 1].flatMap((q) => [box(q * 3.2, s * 3.45, 20.6, 22.1, 0.14, 0.12, BEAM, { thin: true, lean: [-q * 1.3, 0] }), box(s * 3.45, q * 3.2, 20.6, 22.1, 0.12, 0.14, BEAM, { thin: true, lean: [0, -q * 1.3] })])),
    box(0, 0, 21.7, 22.1, 3.5, 0.2, BEAM, thin), round(0, 0, 19.6, 20.1, 1.25, 0.95, 8, '#a8773a', thin), round(0, 0, 20.1, 21.7, 0.95, 0.35, 8, '#b5833f', thin),
    box(0, 0, 22, 24.2, 4.4, 4.4, SHINGLES[0], { taper: [0.62, 0.62] }), box(0, 0, 24.2, 31, 2.73, 2.73, SHINGLES[1], { taper: [0.03, 0.03] }), box(0, 0, 30.8, 32.4, 0.06, 0.06, BEAM, thin),
  );
  door(b, 0, 3.55);
  for (const y of [6.4, 12]) for (const s of ['front', 'back', 'left', 'right'] as const) { const [u, v] = NEXT_TO[s], r = 3.5 - (y + 9) * 0.0135; b.windows.push(panel(u * r, v * r, y, 2, 0.24, s, '#3b3f48', 0.12)); }
  return b;
}

function barn(): Building {
  const b = start(9.4, 6.4, [0, 6.6]), top = 5.6;
  foot(b, 0, 0, 8, 5, 1.1); b.blocks.push(box(0, 0, 1.1, top, 8, 5, PLANK));
  roof(b, 0, 0, top, 8, 5, STRAW[1], PLANK, 'x', 1.4);
  frame(b, 5, 'front', [-7.8, -5, -2.6, 2.6, 5, 7.8], 1.1, top - 0.3); frame(b, -5, 'back', [-7.8, -2.6, 2.6, 7.8], 1.1, top - 0.3);
  b.blocks.push(panel(0, 5, 0, 4.7, 2.35, 'front', BEAM, 0.14), panel(0, 5, 0, 4.4, 2.05, 'front', DARKWOOD, 0.2), panel(0, 5, 0, 4.4, 0.08, 'front', BEAM, 0.24), box(0, 5.8, DEEP / 3, 0.12, 2.6, 0.8, OLD));
  return b;
}

/** Open to the front, with a hearth that glows. */
function smithy(): Building {
  const b = start(6.8, 5.4, [2.4, 5.4]), top = SCALE.eaves;
  b.blocks.push(box(-2.7, -0.4, DEEP, top, 3.2, 3.5, STONE, { rough: 0.012 }), box(3.2, -3.6, DEEP, top - 0.2, 2.8, 0.35, STONE), box(3.2, 0, DEEP, 0.08, 2.9, 3.6, '#8d8070'));
  for (const x of [1, 5.7]) b.blocks.push(box(x, 2.7, DEEP, top - 0.3, 0.26, 0.26, BEAM), box(x + (x < 3 ? 0.2 : -0.2), 2.7, 3.7, top - 0.3, 0.13, 0.13, BEAM, { thin: true, lean: [x < 3 ? 1.1 : -1.1, 0] }));
  const ridge = roof(b, 0, -0.4, top, 5.9, 3.5, SHINGLES[1], PLANK, 'x', 1.3);
  b.blocks.push(box(3.4, -2.4, 0, 1.4, 1.5, 0.95, OLD), round(2.6, 0.9, 0, 0.9, 0.42, 0.36, 7, WOOD, thin), box(2.6, 0.9, 0.9, 1.35, 0.62, 0.22, '#3b3d44', thin), round(4.8, 1.4, 0, 1.1, 0.55, 0.5, 8, PLANK, thin));
  b.windows.push(box(3.4, -2.4, 1.4, 1.55, 1.1, 0.7, EMBERS, thin));
  chimney(b, 3.4, -4.3, ridge + 1, 0.9); door(b, -2.7, 3.1); pane(b, -5.9, -0.4, 2, 'left', 0.45);
  return b;
}

/** Where all bake their bread: a small house with a round oven at its side. */
function bakehouse({ wall }: Look): Building {
  const b = start(6.4, 4.6, [-1.6, 4.6]), top = SCALE.eaves;
  foot(b, -1.6, 0, 3.5, 3.1, 1.6); b.blocks.push(box(-1.6, 0, 1.6, top, 3.5, 3.1, wall));
  const ridge = roof(b, -1.6, 0, top, 3.5, 3.1, SHINGLES[0], wall);
  frame(b, 3.1, 'front', [-4.95, -2.8, -0.4, 1.75], 1.6, top - 0.2, false); frame(b, -3.1, 'back', [-4.95, -1.6, 1.75], 1.6, top - 0.2);
  b.blocks.push(round(4, 0, DEEP, 1.4, 2.3, 2.3, 9, OLD, { rough: 0.02 }), round(4, 0, 1.4, 2.9, 2.15, 1.65, 9, '#a98a70'), round(4, 0, 2.9, 3.7, 1.65, 0.5, 9, '#a98a70'), panel(4, 2.05, 1.5, 1, 0.6, 'front', '#3a2a24', 0.2));
  chimney(b, 2.5, -0.4, ridge + 1.2, 0.75); door(b, -1.6, 3.1); pane(b, -3.9, 3.1, 2.1, 'front', 0.42); pane(b, -5.1, 0, 2.1, 'left', 0.5);
  return b;
}

/* ---------- Small things ---------- */

const small = (blocks: Block[], hx: number, hz: number): Building => ({ blocks, windows: [], smoke: [], half: [hx, hz], door: [0, hz] });
const well = () => small([
  round(0, 0, DEEP, 1.15, 1.5, 1.45, 9, STONE), round(0, 0, 1.15, 1.35, 1.65, 1.65, 9, OLD), round(0, 0, 1.3, 1.37, 1.1, 1.1, 9, '#3f5a66', thin),
  ...[-1, 1].map((s) => box(s * 1.45, 0, 0.5, 3.7, 0.14, 0.14, WOOD, thin)), box(0, 0, 2.9, 3.1, 1.6, 0.1, DARKWOOD, thin), box(0, 0, 3.6, 5.6, 2.1, 1.5, SHINGLES[0], { taper: [1, 0.04] }),
  box(0.2, 0, 1.7, 2.9, 0.03, 0.03, '#d8c8a0', thin), round(0.2, 0, 1.4, 1.9, 0.26, 0.32, 7, PLANK, thin),
], 2.4, 2.4);
/** A market stall under a striped cloth. */
const stall = (color: string) => small([
  box(0, 0, DEEP / 4, 1.2, 2.1, 0.75, PLANK), ...[-1, 1].flatMap((x) => [box(x * 2.2, 1.1, -1, 3.1, 0.08, 0.08, WOOD, thin), box(x * 2.2, -1.1, -1, 3.8, 0.08, 0.08, WOOD, thin)]),
  ...Array.from({ length: 6 }, (_, i) => box(-2.1 + i * 0.84, 0.05, 2.95, 3.75, 0.42, 1.4, i % 2 ? '#dfd0ae' : color, { thin: true, taper: [1, 0.35], lean: [0, -0.75] })),
  ...[-1.4, -0.4, 0.6, 1.5].map((x, i) => box(x, 0.1, 1.2, 1.55, 0.36, 0.45, ['#d8642f', '#8fae3f', '#e8c04a', '#b5523c'][i], { thin: true, taper: [0.7, 0.7] })),
], 2.8, 2);
const haystack = () => small([round(0, 0, -2, 2.3, 2, 2.2, 9, '#c2a25c'), round(0, 0, 2.3, 4.9, 2.35, 0.25, 9, '#cfae66')], 2.6, 2.6);
const woodpile = () => small([
  box(0, 0, -2, 1.7, 2.3, 0.6, WOOD, thin), ...[0, 1].flatMap((r) => Array.from({ length: 5 }, (_, i) => box(-1.8 + i * 0.9, 0.62, 0.15 + r * 0.8, 0.75 + r * 0.8, 0.32, 0.06, (i + r) % 3 ? '#d6b184' : '#c39a6c', thin))),
  box(0, 0, 1.9, 2.4, 2.6, 1, '#7d6a5a', { thin: true, taper: [1, 0.3] }),
], 2.8, 1.2);
/** Washing on a line: where along it, half as wide, how long and which colour. The wind moves it, so it is drawn by src/render/washing.ts. */
export const WASHING = { long: 7, y: 2.72, cloths: [[0.14, 0.7, 1.6, '#eee4cd'], [0.36, 0.5, 1.2, '#6f86a0'], [0.63, 0.75, 1.7, '#e6d9bd'], [0.87, 0.42, 1.2, '#9c4a3a']] } as const;
const washing = ({ long, y } = WASHING) => small([
  ...[-1, 1].map((s) => box(s * long / 2, 0, -1, 2.9, 0.09, 0.09, WOOD, thin)), box(0, 0, y, y + 0.04, long / 2, 0.02, '#efe6d2', thin),
], long / 2 + 0.4, 0.8);
/** Around the foot of the old oak on the green. */
const bench = () => small(ring(8, (a) => box(cos(a) * 2.9, sin(a) * 2.9, -1, 0.75, 0.4, 1.12, PLANK, { turn: -a })), 3.4, 3.4);
/** A bed for vegetables, drawn as rows on the ground. */
const garden = () => small([], 4.5, 3);

export const BUILDINGS = {
  cottage, longhouse, corner, townHouse, bellTower, barn, smithy, bakehouse,
  well, haystack, woodpile, bench, garden, washing: () => washing(),
  /** The cloth has the colour of the wall. */
  stall: ({ wall }: Look) => stall(wall),
} satisfies Record<string, (look: Look) => Building>;
export type BuildingId = keyof typeof BUILDINGS;
