import type { FireKind } from './fires';
import { TAU } from '../sim/math';
import type { PlantKind } from './plants';
import { box, cos, DEEP, limb, ring, round, sin, thin, type Block, type Crown, type Log } from './blocks';
import { longhouse, PADDOCK, peatCutter, runeStone, shipGraves, tor } from './heathland';
import { ferry, fishingHut, GATE, guardians, islandRuin, palace, shipwreck, sunkenVillage } from './lakeland';
import { fallenTrees, hagHut } from './marshland';
import { castleRuin, dwarfGate, monastery, prayerFlags, wizardTower } from './mountland';
import { sleepingGiant, staveChurch, woodcutters } from './pinewood';
import { SCALE } from './scale';
import { cabin, snowHouse, snowmen, spires } from './snowland';
import { cairn, CAIRN_RIBBONS, domedCity, fortress, mound } from './steppeland';
import { charcoal, heart, stairway, treehouses } from './wildwood';

export type { Block, Crown, Log } from './blocks';

export type Rarity = 'common' | 'rare' | 'legendary';

export interface LandmarkKind {
  name: string;
  rarity: Rarity;
  /** Where it stands: names from Land.nameAt(). */
  home: readonly string[];
  /**
   * On dry ground, on open water, across a river with the river along its z axis, on a bank with the river in front (+z),
   * around a forest pool, in the shallow water of a marsh, in the water with the shore behind it (-z), or on a sandbank or
   * a flat shore. All but the first and the bank have their foot at the water.
   */
  place: 'ground' | 'water' | 'across' | 'bank' | 'pool' | 'marsh' | 'shore' | 'shoal';
  /** Room it needs around its middle. */
  radius: number;
  /** Greatest difference in height of the ground inside that room; around a pool, the greatest height of its shore; in a marsh or on a shoal, that of the ground, where below 0 is water. */
  level: number;
  /** Prefers high places. */
  high?: boolean;
  /** Its ends reach the banks: the height of its road there. It is stretched to fit the river. */
  road?: number;
  /** The least and the most it may be stretched, if not by half. */
  stretch?: readonly [number, number];
  /** Places in the model where the ground has to lie between two heights above its foot, and below 0 is water: under a house, a jetty, a boat. */
  needs?: readonly (readonly [x: number, z: number, from: number, to: number])[];
  /** Trees and rocks keep this far from its middle, besides from its blocks. */
  open: number;
  blocks: readonly Block[];
  crowns?: readonly Crown[];
  /** Lying trunks, only drawn. */
  logs?: readonly Log[];
  /** Sails that turn with the wind around a hub, and their length. */
  sails?: { y: number; out: number; length: number };
  /** Fires, whose flames bend in the wind. Their looks are in fires.ts. */
  fires?: readonly Fire[];
  /** Rocks gently on the water. */
  afloat?: boolean;
  /** Only on a hillside that falls at least this much over 50 m; its front looks downhill. */
  slope?: number;
  /** Stands with its back to a hillside: its front looks downhill, the ground before it is nearly even, and 45 m behind it the land is at least this much higher. */
  against?: number;
  /** Only at the bottom of a hollow, where the ground around is higher all around, and by this much on average. */
  hollow?: number;
  /** A wheel that turns in the water around an axle along z. */
  wheel?: { x: number; y: number; z: number; radius: number };
  /** Parts that shine at night, with light around them in this colour. */
  glow?: { blocks: readonly Block[]; color: string; lights: readonly Light[]; strength?: number; /** Dark by day, as windows are. */ windows?: boolean };
  /** Parts that shine as well, but change their colour slowly at night. */
  magic?: { blocks: readonly Block[]; lights: readonly Light[] };
  /** Lines of small flags in the Tibetan colours. They run down to the ground, and the wind moves them. */
  flags?: readonly FlagLine[];
  /** Strokes drawn on the ground: points with x, metres up the slope, and half width. */
  chalk?: readonly Stroke[];
  butterflies?: number;
  /** Where smoke rises. It bends with the wind. */
  smoke?: readonly Smoke[];
  /** Ribbons that stream with the wind. */
  ribbons?: readonly Ribbon[];
  /** A raven perches here, and another circles above. */
  ravens?: readonly [x: number, y: number, z: number];
  /** A stork sits here by its nest, this far above the foot, and another circles above. */
  nest?: number;
  /** A circle where animals are kept, and which. */
  pen?: { x: number; z: number; r: number; flock: readonly string[] };
  /** Plants around its middle. */
  gardens?: readonly Garden[];
}

/** Light in the air around something that shines, and how far it reaches. */
export interface Light { x: number; y: number; z: number; r: number }
/** Where a ribbon is tied, its length, and its colour if it is not one of the blue ones. */
export interface Ribbon { x: number; y: number; z: number; long: number; color?: string }
export interface Fire { x: number; y: number; z: number; kind: FireKind }
/** Runs from the middle, `from` metres above the foot, to the ground at (x, z). */
export interface FlagLine { from: number; x: number; z: number; sag: number }
/** A landmark made of many pieces, with what shines, smokes and burns on it. */
export interface Place { blocks: Block[]; glow: Block[]; lights: Light[]; smoke: Smoke[]; fires?: Fire[] }
export interface Smoke { x: number; y: number; z: number; color: string }

export type Stroke = readonly (readonly [number, number, number])[];

export interface Garden {
  kind: PlantKind;
  /** How many on a square metre, and between which distances from the middle. */
  per: number;
  from: number;
  to: number;
  size: readonly [number, number];
  tints: readonly string[];
  /** How far its edge wanders, metres. */
  ragged?: number;
  /** Only where the ground lies between these heights. Below 0 is water. */
  height?: readonly [number, number];
}

const STONE = '#a89a8c', OLD = '#8f8479', DARK = '#6f645f', PLASTER = '#f4ecdc', ROOF = '#b5523c', WOOD = '#8a6248', MOSS = '#7f8f52', BONE = '#f6edd8';

const gable = (x: number, z: number, y: number, top: number, hx: number, hz: number, color: string) => box(x, z, y, top, hx, hz, color, { taper: [1, 0.03] });

type Side = 'front' | 'back' | 'left' | 'right';
/** A thin panel on a wall: front and back look along z, left and right along x. (x, z) is a point on the wall. */
const panel = (x: number, z: number, y: number, tall: number, half: number, side: Side, color: string, deep = 0.14) =>
  box(x, z, y, y + tall, side === 'left' || side === 'right' ? deep : half, side === 'left' || side === 'right' ? half : deep, color, thin);
const door = (x: number, z: number, y: number, side: Side, deep?: number) => panel(x, z, y, SCALE.door, SCALE.doorHalf, side, '#6b4a35', deep);
const pane = (x: number, z: number, y: number, side: Side, tall = 1.7, half = 0.6) => panel(x, z, y, tall, half, side, '#56647a');
/** A dwelling with its ridge along x and its door in front. Never lower than SCALE.eaves, or it looks like a shed beside a deer. */
const house = (x: number, z: number, y: number, hx: number, hz: number, eaves: number = SCALE.eaves): Block[] => [
  box(x, z, y + DEEP, y + eaves, hx, hz, PLASTER), gable(x, z, y + eaves, y + eaves + hz * 1.05, hx + 0.6, hz + 0.7, ROOF),
  door(x, z + hz, y, 'front'), ...[-1, 1].flatMap((s) => [pane(x + s * hx * 0.62, z + hz, y + 1.6, 'front'), pane(x + s * hx * 0.5, z - hz, y + 1.6, 'back')]),
  box(x + hx * 0.55, z - hz * 0.35, y + eaves, y + eaves + hz * 1.05 + 1.2, 0.6, 0.6, STONE),
];

const windmill: Block[] = [
  round(0, 0, DEEP, 1.5, 7.2, 7, 8, STONE), round(0, 0, 1.5, 22, 6, 4, 8, PLASTER), round(0, 0, 22, 23, 4.7, 4.7, 8, WOOD), round(0, 0, 23, 28.5, 4.4, 0.6, 8, ROOF),
  ...house(16, 2, 0, 6, 4.2), door(0, 5.85, 1.5, 'front'), pane(0, 5.1, 10, 'front'), pane(5.1, 0, 7.5, 'right'), pane(-5.1, 0, 12, 'left'), pane(4.5, 0, 15.5, 'right'),
];

const giantTree: Block[] = [
  ...limb([[0, DEEP, 0, 9], [0, 10, 0, 5.6], [1.5, 30, 0, 4.6], [0, 60, 0, 3]], 9, '#7d5a47', { rough: 0.07 }),
  ...ring(6, (a, i) => limb([[cos(a) * 14, DEEP, sin(a) * 14, 3.2], [cos(a) * 9, 1.5, sin(a) * 9, 2.6], [cos(a) * 3.5, 9 + (i % 3), sin(a) * 3.5, 1]], 5, '#75523f')).flat(),
  ...ring(6, (a, i) => limb([[cos(a) * 2, 28 + (i % 3) * 5, sin(a) * 2, 2.3], [cos(a) * 11, 43 + (i % 2) * 4, sin(a) * 11, 1.7], [cos(a) * 22, 58, sin(a) * 22, 0.8]], 5, '#7d5a47')).flat(),
];
const giantCrowns: Crown[] = [
  { x: 0, y: 73, z: 0, wide: 25, tall: 16, color: '#7fa03c' }, { x: 5, y: 85, z: -4, wide: 14, tall: 9, color: '#94b048' },
  ...ring(6, (a, i): Crown => ({ x: cos(a) * 24, y: 61 + (i % 3) * 3, z: sin(a) * 24, wide: 15 + (i % 2) * 3, tall: 10 + (i % 2) * 1.5, color: ['#6f9438', '#86a540', '#779a3a'][i % 3] })),
];

const abbey: Block[] = [
  box(-8, 0, DEEP, 24, 3, 1.6, STONE, { rough: 0.05 }), box(8, 0, DEEP, 24, 3, 1.6, STONE, { rough: 0.05 }), box(0, 0, 18, 24, 5, 1.5, STONE), box(0, 0, DEEP, 3, 5, 1.4, OLD),
  box(0, 0, 11, 11.8, 5, 0.6, OLD, thin), box(0, 0, 3, 18, 0.5, 0.6, OLD, thin), box(0, 0, 24, 35, 11, 1.5, STONE, { taper: [0.06, 1] }),
  ...[-1, 1].flatMap((s) => [[8, 15], [17, 13], [26, 14], [35, 8]].map(([z, h], i) => box(s * 9.6, z, DEEP, h, 1.5, 1.8, i % 2 ? OLD : STONE, { rough: 0.06, taper: [0.85, 0.85] }))),
  box(-9.6, 12.5, 11.5, 13.5, 1.1, 4.5, STONE), box(9.6, 21.5, 11, 13, 1.1, 4.5, OLD), box(-9.6, 21.5, DEEP, 4, 1, 4, OLD), box(9.6, 12.5, DEEP, 5, 1, 4, OLD),
  box(-14, -1, DEEP, 27, 3.2, 3.2, OLD, { rough: 0.05, taper: [0.92, 0.92] }), box(-14, -1, 27, 31, 2.9, 2.9, OLD, { taper: [0.5, 0.9], lean: [-1.4, 0] }),
];

const LEAN = 0.17;
const leaning: Block[] = [
  round(0, 0, DEEP, 1, 10, 9.5, 12, OLD),
  ...Array.from({ length: 6 }, (_, i) => {
    const y = 1 + i * 7.5, top = i === 5 ? 45 : y + 7.5, r = i === 5 ? 5.2 : 6.6;
    return [
      round(y * LEAN - 3, 0, y, top, r, r, 12, i % 2 ? '#e9dcc4' : PLASTER, { lean: [(top - y) * LEAN, 0] }),
      round(y * LEAN - 3, 0, y, y + 1, r + 1, r + 1, 12, STONE, { lean: [LEAN, 0] }),
    ];
  }).flat(),
  round(45 * LEAN - 3, 0, 45, 46.2, 6, 6, 12, STONE, { lean: [1.2 * LEAN, 0] }), round(46.2 * LEAN - 3, 0, 46.2, 53, 5.4, 0.2, 12, ROOF, { lean: [6.8 * LEAN, 0] }),
  door(-2.6, 6.6, 1, 'front'),
  ...[1, 2, 3, 4].flatMap((i) => [pane((i * 7.5 + 3) * LEAN - 3, 6.6, i * 7.5 + 3, 'front', 2.2), pane((i * 7.5 + 3) * LEAN - 3, -6.6, i * 7.5 + 3, 'back', 2.2)]),
];

const lookout: Block[] = [
  ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => round(x * 5.5, z * 5.5, DEEP, 28, 0.7, 0.5, 5, WOOD, { lean: [-x * 2.6, -z * 2.6] })),
  ...[4, 12, 20].flatMap((y, i) => {
    const w = 5 - i * 0.65;
    return [[0, w], [0, -w], [w, 0], [-w, 0]].map(([x, z]) => box(x, z, y, y + 0.7, x ? 0.3 : w, x ? w : 0.3, '#75523f', thin));
  }),
  ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => box(-s * (4.6 - i * 0.6), s * (4.8 - i * 0.65), 4.6 + i * 8, 12 + i * 8, 0.3, 0.3, '#75523f', { thin: true, lean: [s * (8.6 - i * 1.3), 0] }))),
  box(0, 0, 28, 29, 5, 5, WOOD), box(0, 0, 29, 33.5, 3.3, 3.3, '#a87a55'), door(0, 3.3, 29, 'front'), pane(3.3, 0, 30.5, 'right', 1.5, 1.6),
  pane(-3.3, 0, 30.5, 'left', 1.5, 1.6), pane(0, -3.3, 30.5, 'back', 1.5, 1.6), box(0, 0, 33.5, 39, 4.6, 4.6, '#5f4a3f', { taper: [0.05, 0.05] }),
  box(0, 0, 38.5, 45, 0.12, 0.12, WOOD, thin),
  box(0.95, 0, 42.8, 44.8, 0.95, 0.06, '#d9602f', thin),
  ...[-1, 1].flatMap((s) => [box(s * 4.8, 0, 29.9, 30.2, 0.15, 4.9, '#75523f', thin), box(0, s * 4.8, 29.9, 30.2, 4.9, 0.15, '#75523f', thin)]),
];

const NEEDLE = ['#8d857f', '#a0968d', '#7f7873'];
const needles: Block[] = ([[0, 0, 74, 9], [15, 7, 52, 7], [-13, 9, 60, 7.5], [-6, -16, 43, 6.5], [13, -12, 34, 6], [27, 20, 22, 5]] as const).flatMap(([x, z, h, r], i) => [
  round(x, z, DEEP, h * 0.45, r, r * 0.66, 7, NEEDLE[i % 3], { rough: 0.13, lean: [1.5, i % 2 ? 1 : -1] }),
  round(x + 1.5, z + (i % 2 ? 1 : -1), h * 0.45, h, r * 0.66, 0.7, 7, NEEDLE[(i + 1) % 3], { rough: 0.13, lean: [i % 2 ? 1.6 : -2, 1] }),
]);

const circle: Block[] = [
  ...ring(9, (a, i) => {
    const tall = i < 4 ? 9.5 : [8, 11, 6, 9, 7][i - 4];
    return box(cos(a) * 20, sin(a) * 20, DEEP, tall, 1.3, 2.3, i % 2 ? OLD : STONE, { turn: -a, rough: 0.09, taper: [0.8, 0.82], lean: i === 6 ? [1.2, 1.2] : [0, 0] });
  }),
  ...[0.5, 2.5].map((k) => {
    const a = (k / 9) * TAU, r = 20 * cos(Math.PI / 9);
    return box(cos(a) * r, sin(a) * r, 9.5, 11.5, 1.4, 8.6, OLD, { turn: -a, rough: 0.05 });
  }),
  box(0, 0, DEEP, 1.3, 2.8, 1.4, DARK, { rough: 0.06 }),
];

const GREY = '#8c8680', PALE = '#9a938b';
const giant: Block[] = [
  round(0, -4, DEEP, 9, 21, 17, 9, GREY, { rough: 0.1 }), box(0, -5, 9, 20, 11, 9, GREY, { rough: 0.05 }),
  box(0, -7, 20, 41, 9.5, 6.5, PALE, { taper: [1.28, 0.95], lean: [0, 2], rough: 0.05 }), box(0, -5, 41, 44, 12, 6, MOSS, { taper: [0.6, 0.7], rough: 0.05 }),
  round(0, -3, 43, 47, 4, 4, 7, GREY), round(0, -1.5, 46, 59, 6, 5, 8, PALE, { rough: 0.06, lean: [0, 1.4] }), round(0, -0.2, 59, 62, 5.4, 2.4, 8, MOSS, { rough: 0.08 }),
  box(0, 5, 49.5, 54, 1.1, 1.3, GREY, { taper: [0.7, 0.4] }), box(0, 4.4, 54, 55.4, 4.3, 1, GREY),
  ...[-1, 1].flatMap((s) => [
    box(s * 6.5, 8, 11, 20.5, 4.4, 11, PALE, { rough: 0.05 }), box(s * 6.5, 17, DEEP, 13, 4, 4.2, GREY, { rough: 0.05 }), box(s * 6.5, 21, DEEP, 3, 4.2, 6, PALE, { rough: 0.06 }),
    round(s * 9, 11, 20, 23.5, 3.2, 2.8, 6, GREY, { rough: 0.06 }),
    ...limb([[s * 9.5, 22, 10, 2.6], [s * 15.5, 30, 1, 3], [s * 13, 42, -5, 3.8]], 6, GREY, { rough: 0.05 }),
  ]),
];

const STRATA = ['#b5764f', '#c48a5c', '#a5654a', '#cf9a66'];
const table: Block[] = [
  round(0, 0, DEEP, 15, 60, 41, 13, '#c08a5a', { rough: 0.08 }), round(0, 0, 15, 66, 40, 33, 13, STRATA[0], { rough: 0.05, bands: STRATA }),
  round(0, 0, 66, 74, 36, 35, 13, '#a5654a', { rough: 0.04 }), round(0, 0, 74, 75.5, 34.5, 33, 13, '#a9a24c', { rough: 0.03 }),
  round(41, 30, DEEP, 21, 13, 7, 7, STRATA[1], { rough: 0.12 }), round(-20, -48, DEEP, 28, 12, 5, 7, STRATA[2], { rough: 0.12 }),
];

const arch: Block[] = [
  ...limb([[-46, DEEP, 0, 17], [-40, 18, 1, 11.5], [-32, 36, 0, 9.5], [-20, 50, -1, 8.5]], 8, STRATA[0], { rough: 0.07 }),
  ...limb([[44, DEEP, 2, 14], [39, 16, 1, 10], [33, 34, 0, 8.5], [20, 50, 0, 8]], 8, STRATA[2], { rough: 0.07 }),
  box(0, 0, 45, 60, 25, 8, STRATA[1], { rough: 0.05, taper: [0.82, 0.8] }),
  round(-60, 12, DEEP, 9, 8, 4, 7, STRATA[3], { rough: 0.14 }), round(56, -9, DEEP, 13, 7, 3, 7, STRATA[1], { rough: 0.14 }),
];

const ribs: Block[] = [
  ...Array.from({ length: 8 }, (_, i) => {
    const x = -42 + i * 11.5, k = [0.62, 0.82, 0.95, 1, 0.97, 0.86, 0.7, 0.5][i];
    return [
      box(x, 0, DEEP, 3.5 * k, 3.4, 3 * k, i % 2 ? BONE : '#e6dac0', { rough: 0.07 }),
      ...[-1, 1].flatMap((s) => limb([[x, DEEP, s * 7 * k, 2.4], [x + 1, 7 * k, s * 17 * k, 2.1], [x + 2, 22 * k, s * 21 * k, 1.7], [x + 3.5, 35 * k, s * 17 * k, 1.1], [x + 5, 42 * k, s * 10 * k, 0.35]], 6, BONE)),
    ];
  }).flat(),
  round(57, 0, DEEP, 12, 10, 7.5, 8, BONE, { rough: 0.06 }), box(68, 0, DEEP, 7, 7.5, 5, BONE, { taper: [0.8, 0.75], rough: 0.05 }),
  ...[-1, 1].flatMap((s) => [
    round(63.5, s * 5.2, 5.5, 9.5, 2.2, 1.8, 6, '#6b625e', thin),
    ...limb([[72, 0.5, s * 5, 1.6], [81, 5, s * 9, 1.3], [85, 14, s * 8, 0.8], [83, 22, s * 5, 0.2]], 5, '#efe2c4'),
  ]),
];

const bridge: Block[] = [
  ...[-35, -25, -15, -5, 5, 15, 25, 35].flatMap((x, i) => {
    const top = 9.6 - 3.1 * (x / 35) ** 2;
    return [box(x, 0, top - 2.4, top, 5, 3.6, i % 2 ? STONE : '#b3a596'), ...[-1, 1].map((s) => box(x, s * 3.4, top, top + 1.1, 5, 0.35, OLD))];
  }),
  ...[-30, -10, 10, 30].flatMap((x) => {
    const top = 9.6 - 3.1 * (x / 35) ** 2 - 2;
    return [box(x, 0, DEEP, top - 3.4, 1.8, 3.8, OLD), box(x, 0, top - 3.4, top, 1.8, 3.4, STONE, { taper: [4.6, 1] })];
  }),
];

const viaduct: Block[] = Array.from({ length: 7 }, (_, i) => {
  const x = -66 + i * 22, broken = i === 0 || i === 6;
  return [
    box(x, 0, DEEP, 2.5, 4.2, 5, OLD), box(x, 0, 2.5, 27, 3.6, 4.2, i % 2 ? STONE : '#b3a596', { taper: [0.86, 0.86] }),
    box(x, 0, 27, 34, 3.1, 3.5, STONE, broken ? { taper: [2.1, 1], lean: [i ? -3 : 3, 0], rough: 0.05 } : { taper: [3.56, 1] }),
    box(broken ? x + (i ? -4 : 4) : x, 0, 34, 38, broken ? 7 : 11, 3.7, i % 2 ? '#b3a596' : STONE, broken ? { rough: 0.06, taper: [0.8, 1] } : {}),
    ...(broken ? [] : [-1, 1].map((s) => box(x, s * 3.5, 38, 39.4, 11, 0.4, OLD))),
  ];
}).flat();

const rowboat = (x: number, z: number, turn: number, color: string) => [
  box(x, z, -0.4, 0.75, 1.9, 0.65, color, { turn, taper: [1.25, 1.35] }), box(x, z, 0.75, 0.8, 2.1, 0.7, '#5a4338', { turn, thin: true }),
];
const boats: Block[] = [
  // a small cog: one mast and one square sail, a raised deck at the stern
  box(0, 0, -0.7, 1.6, 3.6, 1.45, WOOD, { taper: [1.12, 1.35] }), box(4, 0, -0.7, 2.2, 1, 1, '#7d5a47', { turn: Math.PI / 4, taper: [1.4, 1.4], lean: [0.7, 0] }),
  box(0, 0, 1.6, 1.68, 3.7, 1.7, '#a87a55', thin),
  box(-3.9, 0, -0.7, 3.2, 1.2, 1.3, '#7d5a47', { taper: [1.25, 1.5], lean: [-0.5, 0] }), ...[-1, 1].map((s) => box(-4.4, s * 1.85, 3.2, 4, 1.5, 0.1, WOOD, thin)),
  box(0.4, 0, 1.6, 14, 0.17, 0.17, '#6b4334', thin), box(0.6, 0, 12.2, 12.5, 0.14, 3.5, '#6b4334', thin),
  box(0.95, 0, 4.4, 12.2, 0.07, 3.3, '#f3e6c8', { taper: [1, 0.94], lean: [-0.3, 0], thin: true, bands: ['#f3e6c8', '#b5523c', '#f3e6c8', '#b5523c', '#f3e6c8'] }),
  box(-0.4, 0, 13.2, 13.9, 0.75, 0.05, '#b5523c', thin),
  ...rowboat(-4, 6.5, 0.7, '#8a6248'), ...rowboat(5, -6, -0.4, '#75523f'),
];

const lighthouse: Block[] = [
  round(-2.5, 0, -11, 3.2, 17, 13.5, 9, '#94837f', { rough: 0.07 }), round(12, 7, -11, 1.4, 5, 2.5, 6, '#857571', { rough: 0.12 }),
  round(0, 0, 3.2, 5, 5.9, 5.6, 10, OLD), round(0, 0, 5, 36, 5.3, 4, 10, STONE, { bands: [STONE, '#b3a596', STONE, OLD, '#b3a596', STONE] }),
  round(0, 0, 36, 38, 4.1, 5.2, 10, OLD),
  ...ring(8, (a) => box(cos(a) * 4.7, sin(a) * 4.7, 38, 39.3, 0.4, 0.95, STONE, { turn: -a })),
  round(0, 0, 38, 39.4, 0.8, 1.7, 8, '#4f4745'), ...ring(4, (a) => box(cos(a + 0.4) * 3.5, sin(a + 0.4) * 3.5, 38, 45, 0.28, 0.28, WOOD, thin)),
  round(0, 0, 45, 51.5, 5, 0.3, 10, ROOF),
  ...house(-9.5, -1, 3.2, 3.8, 3.2),
  door(0, 5.75, 3.2, 'front'), ...[13, 22, 30].map((y) => pane(0, 5.4 - (y - 5) * 0.042, y, 'front')),
];

const THATCH = '#c9a660';
/** Its pen is a ring of low walls around PEN. */
const PEN = { x: 17, z: 1, r: 7 };
const shepherd: Block[] = [
  box(0, 0, DEEP, 1.6, 5.2, 3.7, STONE, { rough: 0.03 }), box(0, 0, 1.6, SCALE.eaves, 5, 3.5, '#efe3cc'),
  ...[-4.9, -1.7, 1.7, 4.9].map((x) => box(x, 3.5, 1.6, SCALE.eaves, 0.2, 0.14, WOOD, thin)), box(0, 3.5, SCALE.eaves - 0.45, SCALE.eaves, 5.1, 0.16, WOOD, thin),
  box(0, 0, SCALE.eaves - 0.3, SCALE.eaves + 4.6, 6, 4.8, THATCH, { taper: [0.86, 0.04] }), box(0, 0, SCALE.eaves + 4.1, SCALE.eaves + 4.8, 5.3, 0.45, '#a98545'),
  box(3.2, -1.2, SCALE.eaves, SCALE.eaves + 5.9, 0.7, 0.7, OLD, { rough: 0.05 }),
  door(0, 3.72, 0, 'front', 0.16), ...[-3.3, 3.3].map((x) => pane(x, 3.56, 2.3, 'front', 1.7, 0.65)), pane(5.06, 0, 2.3, 'right', 1.7, 0.65),
  // the pen, with a gap for a gate
  ...Array.from({ length: 17 }, (_, i) => i).filter((i) => i !== 4).map((i) => { const a = (i / 17) * TAU; return box(17 + cos(a) * 9, 1 + sin(a) * 9, DEEP, 1.35 + (i % 3) * 0.12, 0.5, 1.75, i % 2 ? STONE : OLD, { turn: -a, rough: 0.04 }); }),
  ...[0, 1, 2].map((i) => box(17 + cos(1.48) * 9, 1 + sin(1.48) * 9, 0.4 + i * 0.4, 0.55 + i * 0.4, 1.4, 0.08, WOOD, { thin: true, turn: 0.09 })),
  round(-7.8, 1.5, DEEP, 1.8, 1.7, 1.7, 8, THATCH), round(-7.8, 1.5, 1.8, 3.9, 1.8, 0.2, 8, '#d8b56c'),
];

/** A dead tree, broken off, with a great pile of sticks on top. */
const NEST = 6.1, BARK = '#8c7a66';
const storkNest: Block[] = [
  round(0, 0, DEEP, 0, 0.75, 0.6, 7, BARK), ...limb([[0, 0, 0, 0.6], [0.15, 3, 0.1, 0.42], [0, NEST, 0, 0.34]], 7, BARK, { rough: 0.03 }),
  ...limb([[0.15, 3.1, 0.1, 0.2], [1.5, 4.5, 0.5, 0.07]], 5, BARK, thin), ...limb([[0.1, 2.3, 0, 0.18], [-1.1, 3.5, -0.7, 0.06]], 5, BARK, thin),
  round(0, 0, NEST - 0.15, NEST + 0.65, 0.8, 1.3, 9, '#8a6a48', { rough: 0.09 }), round(0, 0, NEST + 0.65, NEST + 0.72, 1.05, 0.9, 9, '#a5835a', thin),
];

/** Its foot is this far above the water, and the shore this far in front of its middle. */
export const BANK = { foot: 1.4, shore: 4.6 };
const waterMill: Block[] = [
  box(0, 0, DEEP, 2.6, 6.3, 4.6, STONE, { rough: 0.02 }), box(0, 0, 2.6, 10, 6, 4.3, '#efe3cc'),
  ...[-5.9, -2, 2, 5.9].flatMap((x) => [box(x, 4.3, 2.6, 10, 0.22, 0.14, WOOD, thin), box(x, -4.3, 2.6, 10, 0.22, 0.14, WOOD, thin)]),
  ...[4.3, -4.3].map((z) => box(0, z, 5.9, 6.4, 6.1, 0.16, WOOD, thin)),
  box(0, 0, 9.8, 15, 6.9, 5.4, '#b5523c', { taper: [1, 0.03] }), box(3.8, -1.8, 10, 16.4, 0.7, 0.7, OLD),
  door(6.36, -1, 0, 'right', 0.16),
  ...[-4, 0, 4].map((x) => pane(x, 4.36, 7, 'front', 1.8, 0.65)), ...[-1.8, 1.8].map((z) => pane(6.06, z, 7, 'right', 1.8, 0.65)),
  // lean-to for the sacks
  box(-8.6, -0.8, DEEP, 3.8, 2.6, 3.2, '#d9c7a6'), box(-8.4, -0.8, 3.8, 6.2, 3, 3.7, THATCH, { taper: [0.55, 0.9], lean: [1.2, 0] }),
  // jetty and the post that carries the axle
  box(-1, 8.2, DEEP, 3, 0.35, 0.35, WOOD), box(9.6, 5.6, -0.6, -0.2, 3.4, 2.6, '#9a7253'), ...[7, 12.2].map((x) => box(x, 7.8, DEEP, 0.6, 0.18, 0.18, WOOD, thin)),
];

const CAPS = ['#d9574a', '#e0705a', '#c94a52'];
/** Eleven mushrooms in a ring. `glow` is what shines at night. */
function fairyRing(): { blocks: Block[]; glow: Block[] } {
  const blocks: Block[] = [], glow: Block[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, x = cos(a) * 15, z = sin(a) * 15, h = [7.5, 4.2, 9, 5.5, 3.4, 8, 4.8, 6.6, 3.8, 8.6, 5][i], r = h * 0.48, lx = cos(a * 3) * 0.6, lz = sin(a * 2) * 0.6;
    blocks.push(
      round(x, z, DEEP, 0, h * 0.17, h * 0.17, 8, '#efe4cf'), round(x, z, 0, h * 0.68, h * 0.17, h * 0.1, 8, '#f4ead6', { lean: [lx, lz] }),
      round(x + lx, z + lz, h * 0.6, h * 0.78, r * 0.94, r, 10, CAPS[i % 3]), round(x + lx, z + lz, h * 0.78, h * 0.93, r, r * 0.68, 10, CAPS[i % 3]),
      round(x + lx, z + lz, h * 0.93, h, r * 0.68, r * 0.2, 10, CAPS[i % 3]),
    );
    glow.push(round(x + lx, z + lz, h * 0.55, h * 0.605, r * 0.5, r * 0.9, 10, '#a6f0d8', thin));
    for (let j = 0; j < 5; j++) { const b = (j / 5) * TAU + i, q = r * 0.84; glow.push(round(x + lx + cos(b) * q, z + lz + sin(b) * q, h * 0.83, h * 0.9, r * 0.13, r * 0.09, 6, '#fff3cf', thin)); }
  }
  return { blocks, glow };
}

const fairies = fairyRing();

/** Strokes of a horse cut into chalk, in metres across and up the slope, with a half width at each point. */
const chalkHorse: readonly (readonly [number, number, number][])[] = [
  [[-26, 9, 2.6], [-20, 8, 5.4], [-10, 6, 5.6], [2, 6, 5.4], [11, 9, 5.6], [17, 15, 4.6], [22, 24, 3.4], [26, 31, 2.7]], // body and neck
  [[24, 33, 2.4], [29, 32, 3.1], [35, 27, 2.3], [40, 22, 1.9], [41.5, 20.5, 1.5]], [[25, 34, 1], [25.5, 39, 0.3]], // head, ear
  [[22, 34, 0.7], [16, 32, 1.1], [12, 28, 0.3]], [[19, 28, 0.7], [13, 25, 1.1], [9, 21, 0.3]], // mane
  [[-25, 10, 1.6], [-33, 15, 1.7], [-41, 12, 2.1], [-47, 4, 0.4]], // tail
  [[12, 7, 3.4], [22, 4, 2], [31, 5, 1.6], [33, -3, 1.3], [35, -5, 1]], [[9, 4, 3.2], [16, -6, 1.9], [25, -9, 1.5], [24, -18, 1.2], [26, -20, 1]],
  [[-22, 7, 4], [-29, -3, 2.2], [-38, -6, 1.6], [-44, -14, 1.2], [-43, -16, 1]], [[-19, 5, 3.8], [-19, -6, 2.1], [-28, -13, 1.6], [-30, -21, 1.2], [-28, -23, 1]],
];

const LOG = '#5a4436', PLANK = '#6f5542', MOSSY = '#5d6b38', EAVES = '#4c5a30', COBBLE = '#8b8078', GLOW = '#b8ff7a';
/** A crooked hut whose roof bends like a witch's hat, with a cauldron, pumpkins and a fence in front. */
const witchWalls: Block[] = [
  box(0, 0, -9, 0.8, 4.9, 4.1, COBBLE, { rough: 0.05 }),
  box(0, 0, 0.8, 5.8, 4.3, 3.6, PLANK, { taper: [1.12, 1.1], lean: [0.5, 0] }), // the walls lean outwards and to one side
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(x * 4.3, z * 3.6, 0.6, 6, 0.32, 0.32, LOG, { lean: [0.5 + x * 0.5, z * 0.36] }))),
  box(0.5, 0, 5.6, 6.3, 6.1, 5.4, EAVES, { taper: [0.97, 0.95] }),
  box(0.5, 0, 6.3, 10, 5.9, 5.1, MOSSY, { taper: [0.55, 0.36], lean: [0.6, 0.1], rough: 0.03 }), box(1.1, 0.1, 9.9, 13.6, 3.2, 1.8, EAVES, { taper: [0.36, 0.42], lean: [1.3, 0], rough: 0.03 }), box(2.4, 0.1, 13.5, 16.4, 1.1, 0.72, MOSSY, { taper: [0.08, 0.08], lean: [2.1, 0.2] }), // bent like a hat
  box(-5, -0.6, -9, 4, 1.2, 1.2, COBBLE, { rough: 0.05, taper: [0.8, 0.8] }),
  box(-5, -0.6, 4, 9, 0.95, 0.95, COBBLE, { lean: [-0.9, 0.2], taper: [0.85, 0.85], rough: 0.05 }),
  box(-5.9, -0.4, 9, 13, 0.8, 0.8, COBBLE, { lean: [1.1, 0], taper: [0.9, 0.9], rough: 0.05 }), box(-4.8, -0.4, 12.9, 13.5, 1, 1, '#6d645e'),
  box(6.6, -0.6, -9, 3.6, 2.2, 2.5, LOG), box(6.4, -0.6, 3.6, 6.2, 2.9, 3.1, EAVES, { taper: [0.35, 0.95], lean: [-1.6, 0] }), // shed
  box(-1.5, 3.85, 0.8, 3.9, 0.85, 0.2, '#3f5a4a', { thin: true, lean: [0.3, 0.2] }), box(-1.5, 3.8, 0.6, 4.3, 1.15, 0.12, LOG, { thin: true, lean: [0.35, 0.22] }),
  ...[0, 1, 2].map((i) => box(-1.5, 5.2 - i * 0.45, -2, 0.27 * (i + 1), 1.3, 0.4, COBBLE)),
  box(-1.3, 5.3, 4.4, 5, 1.9, 1.5, MOSSY, { taper: [0.9, 0.5], lean: [0, -0.4] }), ...[-1, 1].map((s) => round(-1.4 + s * 1.5, 6.4, -2, 4.5, 0.13, 0.13, 5, LOG, thin)),
  ...[-1.1, 0.4].map((x, i) => box(x - 5.6, 5.6 + i * 1.4, -1, 1.5, 0.12, 0.12, LOG, { thin: true, lean: [i ? 0.2 : -0.3, 0] })),
  ...[[-7.5, 7.5], [-5.2, 8.4], [-3, 9], [2.6, 9], [5, 8.4], [7.4, 7.4], [9, 5.4]].map(([x, z], i) => box(x, z, -1, 1.35 + (i % 3) * 0.15, 0.13, 0.13, LOG, { thin: true, lean: [(i % 2 ? 1 : -1) * 0.16, 0.1] })),
  ...([[-7.5, 7.5, 2.3, 0.9], [-5.2, 8.4, 2.2, 0.6], [2.6, 9, 2.4, -0.6], [5, 8.4, 2.4, -1]] as const).map(([x, z, dx, dz]) => box(x + dx / 2, z + dz / 2, 0.8, 1, dx / 2, 0.08, PLANK, { thin: true, turn: -Math.atan2(dz, dx) })),
];
const witchGlow: Block[] = [
  box(2.1, 3.85, 2.3, 4, 0.75, 0.16, GLOW, { thin: true, lean: [0.18, 0.12] }), box(0.9, 4.85, 7.9, 9.2, 0.55, 0.12, GLOW, thin),
];
const witchFrames: Block[] = [
  box(2.1, 3.8, 2.1, 4.2, 0.98, 0.12, LOG, { thin: true, lean: [0.2, 0.14] }), box(2.1, 3.98, 2.3, 4, 0.08, 0.14, LOG, { thin: true, lean: [0.18, 0.12] }),
  box(2.1, 3.98, 3.05, 3.2, 0.75, 0.14, LOG, { thin: true, lean: [0.02, 0.02] }),
  box(0.9, 3.4, 6.9, 9.5, 1, 1.45, PLANK), box(0.9, 3.2, 9.4, 10.7, 1.45, 1.95, EAVES, { taper: [0.05, 0.95] }), box(0.9, 4.98, 7.9, 9.2, 0.06, 0.06, LOG, thin), // dormer
];
const POT = '#2d2c30', PUMPKIN = '#dd7f2c', CAP = '#c9402f';
const witchHut: Block[] = [
  ...witchWalls, ...witchFrames,
  round(6, 6.2, 0.2, 0.9, 0.45, 0.8, 8, POT), round(6, 6.2, 0.9, 1.55, 0.8, 0.68, 8, POT), round(6, 6.2, 1.5, 1.68, 0.78, 0.78, 8, '#3c3a40'),
  ...([[-4.6, 6.3, 0.75], [-6.1, 6.2, 0.5], [-5.4, 7.2, 0.42], [3.9, 6.9, 0.5]] as const).flatMap(([x, z, r]) => [round(x, z, -0.3, r * 0.6, r * 0.7, r, 7, PUMPKIN, thin), round(x, z, r * 0.6, r * 1.2, r, r * 0.45, 7, PUMPKIN, thin), round(x, z, r * 1.2, r * 1.6, 0.08, 0.05, 4, '#5f7a3a', thin)]),
  ...([[8.6, 7.6, 1.2], [9.3, 8.4, 0.8], [-8.4, 5.2, 1.3], [-9, 6.3, 0.9], [2.3, 5.4, 0.8]] as const).flatMap(([x, z, k]) => [round(x, z, -0.5, 0.45 * k, 0.11 * k, 0.08 * k, 5, '#f3e9d6', thin), round(x, z, 0.4 * k, 0.68 * k, 0.33 * k, 0.03, 7, CAP, thin)]),
];

/* What grows on the floor of the Wild wood around a landmark. */
const garden = (kind: PlantKind, size: Garden['size'], tints: readonly string[]) => (per: number, from: number, to: number, more: Partial<Garden> = {}): Garden => ({ kind, per, from, to, size, tints, ...more });
const tufts = garden('tuft', [0.8, 1.4], ['#4f7a3a', '#5d8842', '#446e36']), ferns = garden('fern', [0.8, 1.5], ['#ffffff']), foxgloves = garden('foxglove', [0.8, 1.2], ['#ffffff']), berries = garden('blueberry', [0.8, 1.3], ['#ffffff']);

const village = treehouses(), old = heart(), kiln = charcoal(), stairs = stairway(), camp = woodcutters(), church = staveChurch(), sleeper = sleepingGiant();
const runes = runeStone(), graves = shipGraves(), hall = longhouse(), peat = peatCutter(), granite = tor();
/* and of the Heath */
const heather = garden('heather', [0.8, 1.4], ['#ffffff', '#fff2fa', '#f0e8ea']), dry = garden('tuft', [0.7, 1.3], ['#c9b568', '#b9a658', '#a3a052']);

const lodge = cabin(), dome = snowHouse(), men = snowmen(), prayers = prayerFlags(), wizard = wizardTower(), monks = monastery(), gate = dwarfGate(), hag = hagHut(), deadwood = fallenTrees();
const fisher = fishingHut(), raft = ferry(), keep = islandRuin(), drowned = sunkenVillage(), wreck = shipwreck(), towers = palace(), kings = guardians();

const kind = <T extends Record<string, LandmarkKind>>(kinds: T) => kinds;

/**
 * At least two for each large biome, and for mountains, rivers and lakes. A new one only needs an entry here.
 * Some have no blocks and are only drawn, on the ground or above it.
 * Adding or changing entries moves landmarks in existing worlds, but never touches the land itself.
 */
export const LANDMARKS = kind({
  windmill: { name: 'Windmill', rarity: 'common', home: ['Meadow'], place: 'ground', radius: 20, level: 4, open: 22, high: true, blocks: windmill, sails: { y: 23.6, out: 5.4, length: 14.5 } },
  shepherd: { name: 'Shepherd\'s hut', rarity: 'common', home: ['Meadow'], place: 'ground', radius: 26, level: 5, open: 28, blocks: shepherd, pen: { ...PEN, flock: ['sheep', 'sheep', 'sheep', 'lamb', 'sheep', 'darkSheep'] } },
  storkNest: { name: 'Stork nest', rarity: 'common', home: ['Meadow'], place: 'ground', radius: 7, level: 2.5, open: 10, blocks: storkNest, nest: NEST + 0.72 },
  chalkHorse: { name: 'Chalk horse', rarity: 'rare', home: ['Meadow'], place: 'ground', radius: 48, level: 40, slope: 5, open: 54, blocks: [], chalk: chalkHorse },
  fairyRing: {
    name: 'Fairy ring', rarity: 'rare', home: ['Meadow'], place: 'ground', radius: 20, level: 4, open: 22, blocks: fairies.blocks, glow: { blocks: fairies.glow, color: '#5fe0a8', lights: [{ x: 0, y: 3, z: 0, r: 20 }] },
    gardens: [{ kind: 'tuft', per: 1.6, from: 11, to: 20, size: [0.9, 1.5], tints: ['#4f8a44', '#5c9850'], ragged: 2 }, { kind: 'bloom', per: 0.4, from: 0, to: 12, size: [0.8, 1.3], tints: ['#f6f1e4', '#b9a4ea'] }],
  },
  butterflies: {
    name: 'Butterfly hollow', rarity: 'rare', home: ['Meadow'], place: 'ground', radius: 30, level: 12, hollow: 1, open: 24, blocks: [], butterflies: 110,
    gardens: [{ kind: 'bloom', per: 0.45, from: 0, to: 30, size: [1, 1.8], tints: ['#e78fb3', '#b58be0', '#f6f1e4', '#f4c64a', '#e78fb3'], ragged: 9 }],
  },
  giantTree: { name: 'Giant tree', rarity: 'legendary', home: ['Meadow', 'Wild wood'], place: 'ground', radius: 17, level: 6, open: 24, blocks: giantTree, crowns: giantCrowns },
  abbey: { name: 'Abbey ruin', rarity: 'common', home: ['Wild wood'], place: 'ground', radius: 34, level: 7, open: 44, blocks: abbey, ravens: [0, 35, 0] },
  leaning: { name: 'Leaning tower', rarity: 'rare', home: ['Wild wood', 'Meadow'], place: 'ground', radius: 11, level: 4, open: 28, blocks: leaning, ravens: [6, 53, 0] },
  witchHut: {
    name: 'Witch\'s hut', rarity: 'rare', home: ['Wild wood'], place: 'ground', radius: 13, level: 3.5, open: 30, blocks: witchHut, smoke: [{ x: -4.8, y: 13.5, z: -0.4, color: '#a5e08a' }], ravens: [4.5, 16.3, 0.3],
    glow: { blocks: [...witchGlow, round(6, 6.2, 1.6, 1.74, 0.66, 0.66, 8, GLOW, thin)], color: '#7dff6a', lights: [{ x: 0, y: 3.5, z: 0, r: 13 }] },
    gardens: [tufts(0.35, 10, 28, { tints: ['#4f7a3a', '#446e36'], ragged: 5 }), ferns(0.04, 9, 28, { size: [0.8, 1.4] }), foxgloves(0.03, 9, 24)],
  },
  treehouses: {
    name: 'Treehouse village', rarity: 'rare', home: ['Wild wood'], place: 'ground', radius: 27, level: 6, open: 40, blocks: village.blocks, crowns: village.crowns, smoke: village.smoke,
    glow: { blocks: village.glow, color: '#ffb45a', lights: village.lights },
    gardens: [ferns(0.035, 3, 42), tufts(0.2, 0, 42), foxgloves(0.014, 8, 40)],
  },
  charcoal: {
    name: 'Charcoal burner\'s hut', rarity: 'common', home: ['Wild wood'], place: 'ground', radius: 14, level: 3.5, open: 27, blocks: kiln.blocks, smoke: kiln.smoke,
    glow: { blocks: kiln.glow, color: '#ff9a4a', lights: kiln.lights },
    gardens: [tufts(0.25, 13, 30, { ragged: 5 }), ferns(0.05, 17, 30), foxgloves(0.02, 17, 29)],
  },
  stairway: {
    name: 'Sunken stairway', rarity: 'rare', home: ['Wild wood'], place: 'ground', radius: 14, level: 2.2, open: 26, blocks: stairs.blocks,
    glow: { blocks: stairs.glow, color: '#ff9a4a', lights: stairs.lights, strength: 1.2 },
    gardens: [tufts(0.25, 20, 30), ferns(0.05, 20, 30), foxgloves(0.02, 20, 29)],
  },
  heart: {
    name: 'Heart of the wood', rarity: 'legendary', home: ['Wild wood', 'Forest pool'], place: 'pool', radius: 30, level: 8, open: 46, blocks: old.blocks, crowns: old.crowns,
    glow: { blocks: old.glow, color: '#5fe0c8', lights: old.lights, strength: 0.7 },
    gardens: [
      { kind: 'lily', per: 0.07, from: 0, to: 19, size: [0.9, 1.5], tints: ['#ffffff'], height: [-3, -0.7], ragged: 12 },
      ferns(0.09, 20, 47, { size: [0.9, 1.7], height: [0.5, 14] }),
      foxgloves(0.02, 22, 46, { height: [0.7, 14] }),
    ],
  },
  lookout: { name: 'Lookout tower', rarity: 'common', home: ['Pine forest'], place: 'ground', radius: 8, level: 5, open: 11, high: true, blocks: lookout },
  needles: { name: 'Rock needles', rarity: 'rare', home: ['Pine forest'], place: 'ground', radius: 28, level: 10, open: 20, blocks: needles },
  woodcutters: {
    name: 'Woodcutters\' camp', rarity: 'common', home: ['Pine forest'], place: 'ground', radius: 18, level: 4, open: 27, blocks: camp.blocks, smoke: camp.smoke, fires: camp.fires,
    glow: { blocks: camp.glow, color: '#ffa04a', lights: camp.lights },
    gardens: [tufts(0.2, 15, 30, { ragged: 5 }), berries(0.07, 18, 31)],
  },
  staveChurch: {
    name: 'Stave church', rarity: 'rare', home: ['Pine forest'], place: 'ground', radius: 20, level: 4.5, open: 27, high: true, blocks: church.blocks,
    glow: { blocks: church.glow, color: '#ffb45a', lights: church.lights },
    gardens: [tufts(0.2, 12, 30), berries(0.06, 21, 31)],
  },
  sleeper: { name: 'Sleeping giant', rarity: 'legendary', home: ['Pine forest'], place: 'ground', radius: 74, level: 13, open: 0, blocks: sleeper.blocks, smoke: sleeper.smoke },
  circle: { name: 'Stone circle', rarity: 'common', home: ['Heath'], place: 'ground', radius: 23, level: 6, open: 26, blocks: circle },
  runeStone: {
    name: 'Rune stone', rarity: 'common', home: ['Heath'], place: 'ground', radius: 11, level: 3, open: 14, high: true, blocks: runes.blocks,
    glow: { blocks: runes.glow, color: '#ff7a4a', lights: runes.lights, strength: 0.8 },
    gardens: [heather(0.5, 11, 16), dry(0.25, 7.5, 12)],
  },
  peatCutter: {
    name: 'Peat cutter\'s hut', rarity: 'common', home: ['Heath'], place: 'ground', radius: 18, level: 3.5, open: 25, blocks: peat.blocks, smoke: peat.smoke,
    glow: { blocks: peat.glow, color: '#ffb45a', lights: peat.lights },
    gardens: [heather(0.35, 21, 28, { ragged: 4 }), dry(0.12, 12, 24)],
  },
  shipGraves: {
    name: 'Ship graves', rarity: 'rare', home: ['Heath'], place: 'ground', radius: 38, level: 5, open: 43, blocks: graves.blocks, ravens: [0.25, 16.8, 0.2],
    glow: { blocks: [], color: '#7fc8ff', lights: graves.lights, strength: 0.8 },
    gardens: [dry(0.12, 8, 44), heather(0.3, 38, 48, { ragged: 5 })],
  },
  longhouse: {
    name: 'Longhouse', rarity: 'rare', home: ['Heath'], place: 'ground', radius: 26, level: 4.5, open: 33, blocks: hall.blocks, smoke: hall.smoke, fires: hall.fires, pen: { ...PADDOCK, flock: ['chestnut', 'darkPony', 'duncoat', 'ponyFoal'] },
    glow: { blocks: hall.glow, color: '#ffb45a', lights: hall.lights },
    gardens: [heather(0.35, 29, 37, { ragged: 5 }), dry(0.07, 9, 34)],
  },
  tor: { name: 'Granite tor', rarity: 'rare', home: ['Heath'], place: 'ground', radius: 27, level: 9, open: 30, high: true, blocks: granite, gardens: [heather(0.3, 22, 34, { ragged: 5 })] },
  giant: { name: 'Stone giant', rarity: 'legendary', home: ['Heath'], place: 'ground', radius: 27, level: 8, open: 34, blocks: giant },
  table: { name: 'Table rock', rarity: 'common', home: ['Dry steppe'], place: 'ground', radius: 60, level: 12, open: 0, blocks: table },
  arch: { name: 'Rock arch', rarity: 'rare', home: ['Dry steppe'], place: 'ground', radius: 60, level: 12, open: 30, blocks: arch },
  cairn: { name: 'Stone cairn', rarity: 'common', home: ['Dry steppe'], place: 'ground', radius: 19, level: 4, open: 8, high: true, blocks: cairn(), ribbons: CAIRN_RIBBONS },
  mound: { name: 'Burial mound', rarity: 'common', home: ['Dry steppe'], place: 'ground', radius: 40, level: 5, open: 32, blocks: mound() },
  fortress: { name: 'Clay fortress', rarity: 'rare', home: ['Dry steppe'], place: 'ground', radius: 42, level: 5, open: 46, blocks: fortress() },
  domedCity: { name: 'City of blue domes', rarity: 'legendary', home: ['Dry steppe'], place: 'ground', radius: 68, level: 7, open: 62, blocks: domedCity() },
  spires: { name: 'Ice spires', rarity: 'common', home: ['Snowfield'], place: 'ground', radius: 24, level: 9, open: 24, blocks: spires() },
  cabin: {
    name: 'Hunter\'s cabin', rarity: 'common', home: ['Snowfield'], place: 'ground', radius: 16, level: 3.5, open: 22, blocks: lodge.blocks, smoke: lodge.smoke,
    glow: { blocks: lodge.glow, color: '#ffb45a', lights: lodge.lights },
  },
  igloo: { name: 'Igloo', rarity: 'rare', home: ['Snowfield'], place: 'ground', radius: 14, level: 3, open: 20, blocks: dome.blocks, glow: { blocks: dome.glow, color: '#ffb45a', lights: dome.lights } },
  snowmen: { name: 'Snowmen', rarity: 'rare', home: ['Snowfield'], place: 'ground', radius: 12, level: 2.5, open: 22, blocks: men.blocks, ribbons: men.scarves },
  ribs: { name: 'Giant ribs', rarity: 'legendary', home: ['Snowfield'], place: 'ground', radius: 70, level: 13, open: 24, blocks: ribs },
  prayerFlags: { name: 'Prayer flags', rarity: 'common', home: ['Mountains'], place: 'ground', radius: 17, level: 11, open: 20, high: true, blocks: prayers.blocks, flags: prayers.lines },
  wizardTower: {
    name: 'Wizard tower', rarity: 'rare', home: ['Mountains'], place: 'ground', radius: 15, level: 14, open: 22, high: true, blocks: wizard.blocks, smoke: wizard.smoke,
    glow: { blocks: wizard.glow, color: '#ffb84a', lights: [] }, magic: wizard.magic,
  },
  castle: { name: 'Castle ruin', rarity: 'rare', home: ['Mountains'], place: 'ground', radius: 34, level: 24, open: 38, high: true, blocks: castleRuin().blocks, ravens: [-1.5, 40.6, -15.9] },
  monastery: { name: 'Cliff monastery', rarity: 'rare', home: ['Mountains'], place: 'ground', radius: 36, level: 0, against: 14, open: 20, blocks: monks.blocks, glow: { blocks: monks.glow, color: '#ffb84a', lights: monks.lights } },
  dwarfGate: { name: 'Dwarf gate', rarity: 'legendary', home: ['Mountains'], place: 'ground', radius: 44, level: 0, against: 14, open: 34, blocks: gate.blocks, fires: gate.fires, glow: { blocks: gate.glow, color: '#ffb84a', lights: gate.lights } },
  fallenTrees: { name: 'Fallen trees', rarity: 'common', home: ['Marsh'], place: 'marsh', radius: 17, level: 0.9, open: 0, blocks: deadwood.blocks, logs: deadwood.logs },
  hagHut: {
    name: 'Hag\'s hut', rarity: 'legendary', home: ['Marsh'], place: 'marsh', radius: 13, level: -0.4, open: 15, blocks: hag.blocks, smoke: hag.smoke,
    glow: { blocks: hag.glow, color: '#ffa53d', lights: hag.lights },
  },
  bridge: { name: 'Stone bridge', rarity: 'common', home: ['River'], place: 'across', radius: 40, level: 0, road: 6.5, open: 0, blocks: bridge },
  waterMill: { name: 'Water mill', rarity: 'common', home: ['River'], place: 'bank', radius: 13, level: 3.4, open: 11, blocks: waterMill, wheel: { x: -1, y: 2.4, z: 6.4, radius: 4.6 } },
  viaduct: { name: 'Viaduct', rarity: 'rare', home: ['River'], place: 'across', radius: 76, level: 18, open: 0, blocks: viaduct },
  boats: { name: 'Moored boats', rarity: 'common', home: ['Lake', 'Pond', 'River'], place: 'water', radius: 10, level: 0, open: 0, blocks: boats, afloat: true },
  lighthouse: { name: 'Lighthouse', rarity: 'rare', home: ['Lake'], place: 'water', radius: 17, level: 0, open: 0, blocks: lighthouse, fires: [{ x: 0, y: 39.3, z: 0, kind: 'beacon' }] },
  fishingHut: {
    name: 'Fishing hut', rarity: 'common', home: ['Lake', 'River'], place: 'shore', radius: 16, level: 0, open: 0, blocks: fisher.blocks, logs: fisher.logs, smoke: fisher.smoke,
    needs: [[0, 0, -12, -0.7], [-6, 4, -12, -0.7], [6, 4, -12, -0.7], [11, 1, -12, -0.7], [-3, 9, -12, -0.9], [0, -22.5, 0.3, 2.7]], glow: { blocks: fisher.glow!, color: '#ffb04a', lights: fisher.lights!, windows: true },
  },
  ferry: {
    name: 'Ferry', rarity: 'common', home: ['River'], place: 'across', radius: 32, level: 4, road: 3, stretch: [0.75, 1.25], open: 44, blocks: raft.blocks, logs: raft.logs, smoke: raft.smoke,
    needs: [[5, 0, -12, -0.8], [-32, -8, 2, 5.4], [-26, -14, -5, 5], [-38, -14, 2, 9.5], [-28.5, 6, 0, 5]], glow: { blocks: raft.glow!, color: '#ffb04a', lights: raft.lights!, windows: true },
  },
  islandRuin: { name: 'Island ruin', rarity: 'rare', home: ['Lake'], place: 'water', radius: 30, level: 0, open: 0, blocks: keep.blocks, crowns: keep.crowns, ravens: [-8.5, 33.5, -10.1] },
  sunkenVillage: {
    name: 'Sunken village', rarity: 'rare', home: ['Lake'], place: 'water', radius: 38, level: -5, open: 0, blocks: drowned.blocks,
    glow: { blocks: drowned.glow!, color: '#8fe8d0', lights: drowned.lights!, windows: true },
  },
  shipwreck: { name: 'Shipwreck', rarity: 'rare', home: ['Lake', 'River'], place: 'shoal', radius: 14, level: 1.7, open: 20, blocks: wreck.blocks, logs: wreck.logs, ribbons: wreck.ribbons, needs: [[0, 0, -0.6, 1.2], [-9, 0, -1.2, 1.4], [9, 0, -1.2, 1.4]] },
  guardians: { name: 'River guardians', rarity: 'legendary', home: ['River'], place: 'across', radius: GATE, level: 6, open: 0, blocks: kings.blocks, fires: kings.fires, needs: [[-20, 0, -12, -0.5], [20, 0, -12, -0.5], [-GATE, 0, -3, 5], [GATE, 0, -3, 5]] },
  palace: { name: 'Lake palace', rarity: 'legendary', home: ['Lake'], place: 'water', radius: 52, level: 0, open: 0, blocks: towers.blocks, glow: { blocks: towers.glow!, color: '#ffb04a', lights: towers.lights!, windows: true } },
});

export type LandmarkId = keyof typeof LANDMARKS;
export const landmarkKind = (id: LandmarkId): LandmarkKind => LANDMARKS[id];
