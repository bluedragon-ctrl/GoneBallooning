import { HERDS, type HerdKind } from './animals';
import type { Garden } from './landmarks';

export type PlantKind =
  | 'beech' | 'copper' | 'lime' | 'cherry' | 'elder' | 'fallen' | 'fern' | 'foxglove' | 'lily' | 'willow' | 'reedBed'
  | 'heather' | 'oldHeather' | 'gorse' | 'windPine' | 'rowan' | 'granite' | 'graniteStack'
  | 'featherGrass' | 'wormwood' | 'saxaul' | 'elm' | 'slab'
  | 'iceBlock' | 'crack'
  | 'larch' | 'dwarfPine' | 'alpenrose'
  | 'spruce' | 'scots' | 'bogpine' | 'boulder' | 'blueberry' | 'cotton'
  | 'oak' | 'birch' | 'pine' | 'snowpine' | 'leafy' | 'shrub' | 'dead' | 'reed' | 'tuft' | 'bloom' | 'rock';

/** Outline of the solid plants at size 1, as in render/plantModels.ts. Branches slow the balloon, trunks and rocks stop it. */
export interface PlantShape {
  top: number;
  /** Widest radius of the branches (or of the rock), and the height at which they begin. */
  wide: number;
  from: number;
  /** Radius of the trunk; 0 for none. */
  trunk: number;
  /** Branches narrow evenly to a point; otherwise they are round. */
  pointed?: boolean;
  /** How far the middle of the branches lies from the trunk, towards +x of the model. */
  off?: number;
}

export const PLANT_SHAPES: Partial<Record<PlantKind, PlantShape>> = {
  pine: { top: 6.95, wide: 2.1, from: 1.25, trunk: 0.3, pointed: true },
  snowpine: { top: 6.95, wide: 2.1, from: 1.25, trunk: 0.3, pointed: true },
  oak: { top: 16.9, wide: 8.6, from: 7.6, trunk: 1.7 },
  birch: { top: 9.7, wide: 1.7, from: 4.4, trunk: 0.28 },
  beech: { top: 18.4, wide: 6.6, from: 7.6, trunk: 0.75 },
  copper: { top: 18.4, wide: 6.6, from: 7.6, trunk: 0.75 },
  lime: { top: 15.8, wide: 3.9, from: 4.3, trunk: 0.5 },
  cherry: { top: 9.4, wide: 3.8, from: 3.9, trunk: 0.32 },
  elder: { top: 32.6, wide: 11.6, from: 16, trunk: 2.4 },
  spruce: { top: 12.5, wide: 2, from: 0.9, trunk: 0.32, pointed: true },
  scots: { top: 14.8, wide: 4.8, from: 9.2, trunk: 0.48 },
  bogpine: { top: 4.3, wide: 1.55, from: 2.2, trunk: 0.16 },
  leafy: { top: 5.9, wide: 1.9, from: 2, trunk: 0.25 },
  elm: { top: 10.4, wide: 4.3, from: 3.2, trunk: 0.6, off: 0.6 },
  saxaul: { top: 3.1, wide: 2.1, from: 0.9, trunk: 0.2 },
  slab: { top: 1.15, wide: 2, from: 0, trunk: 0 },
  dead: { top: 4.6, wide: 1, from: 1.8, trunk: 0.2 },
  shrub: { top: 1.15, wide: 1, from: 0, trunk: 0 },
  rock: { top: 0.95, wide: 1.25, from: 0, trunk: 0 },
  iceBlock: { top: 1.5, wide: 1.45, from: 0, trunk: 0 },
  boulder: { top: 1.05, wide: 1.25, from: 0, trunk: 0 },
  granite: { top: 1.3, wide: 1.45, from: 0, trunk: 0 },
  graniteStack: { top: 3.4, wide: 1.8, from: 0, trunk: 0 },
  willow: { top: 10.1, wide: 4.4, from: 3.9, trunk: 0.85, off: 0.5 },
  larch: { top: 9.6, wide: 1.85, from: 1.6, trunk: 0.26, pointed: true },
  dwarfPine: { top: 1.95, wide: 1.9, from: 0, trunk: 0 },
  gorse: { top: 2.2, wide: 1.75, from: 0, trunk: 0 },
  windPine: { top: 7.9, wide: 3.4, from: 2.9, trunk: 0.55, off: 2.7 },
  rowan: { top: 7.3, wide: 2.5, from: 3.2, trunk: 0.24 },
};

/** Solid all through: the balloon can stand on them, and no rule for trees applies. */
export const isRock = (kind: PlantKind) => kind === 'rock' || kind === 'boulder' || kind === 'granite' || kind === 'graniteStack' || kind === 'slab' || kind === 'iceBlock';

/** No other tree stands this close to one of these. */
export const ROOM: Partial<Record<PlantKind, number>> = { oak: 13, elder: 9 };

export interface PlantEntry {
  kind: PlantKind;
  /** How many per chunk where this biome is pure. */
  count: number;
  size: readonly [number, number];
  tints?: readonly string[];
  /** Grows only in groves: small patches where it stands close together. */
  grove?: boolean;
  /** Grows only at the edges of clearings. */
  edge?: boolean;
  /** Each brings this many more of its kind close by. For narrow trees and low bushes, which could not cover the land within the tries of a chunk. */
  company?: number;
  /** Grows only on rises, higher than the land around. */
  rise?: boolean;
  /** Grows only where the ground lies between these heights, metres above the water. Its company too. */
  between?: readonly [number, number];
  /** In patches of land this one grows instead. */
  instead?: PlantEntry;
  /** One of these grows, by the patch of the biome it falls into, or nothing. Only its own count matters. */
  by?: readonly (PlantEntry | null)[];
  /** All of them point almost the same way, as the wind has shaped them. */
  leans?: boolean;
}

export interface Cover {
  /** Trees and rocks: drawn at every distance, and solid. At most TRIES_BIG in total. */
  big: readonly PlantEntry[];
  /** Grass and flowers: drawn close by only. At most TRIES_SMALL in total. */
  small: readonly PlantEntry[];
  /** Closed forest with clearings in it: their size in metres, and the noise level below which one opens. Without it trees merely thin out here and there. */
  clearings?: { size: number; level: number };
  /** Small biomes only: the lowest ground anything grows on. Without it, plants also stand in shallow water. */
  lowest?: number;
  /** Which herds live here, by chance; see animals.ts. */
  herds: readonly HerdKind[];
}

export interface Biome extends Cover {
  name: string;
  /** Position in (warmth, wetness); neighbours blend by distance. Null for mountains, which lie where the ranges are. */
  at: readonly [number, number] | null;
  hill: number;
  ground: readonly [string, string];
  /** Colour of lakes and rivers: in the shallows, and in the deep. It is the colour of their bed, seen through the water. */
  water: readonly [shallow: string, deep: string];
  /** How much of the banks is cliff (lakes only), gravel and reeds, 0 to 1. The rest is sand. See `banks` in generator.ts. */
  banks: { cliffs: number; gravel: number; reeds: number };
  /** Splits the land into patches with a cover and a ground of their own. */
  patches?: Patches;
  /** Low mist lies on the ground here instead of at water level, and is this many times as thick as over lakes. */
  mist?: number;
  /** Part of the usual number of herds. Without it 1. */
  herdShare?: number;
  /** How well northern lights show from here, 0 (left out) to 1. Below about 0.45 only the strong ones do. */
  north?: number;
}

export interface Patches {
  /** How large they are, metres. */
  size: number;
  /** One less than there are patches: noise above the first level gives the first patch, below the last the last one. */
  levels: readonly number[];
  /** The patches are zones by height instead: the levels are metres above the snow line of the place, so in warm land every zone lies higher. */
  byHeight?: boolean;
  grounds: readonly (readonly [string, string])[];
}

/** Placement attempts per chunk. */
export const TRIES_BIG = 360;
export const TRIES_SMALL = 240;

const p = (kind: PlantKind, count: number, min: number, max: number, tints?: readonly string[]): PlantEntry =>
  ({ kind, count, size: [min, max], tints });

/** Small differences between trees of one kind. */
const LEAVES = ['#ffffff', '#f4ffdc', '#e2f2d6', '#fff8dc'];

/** Reeds, most of them gold. */
export const REEDS = ['#c2a75c', '#b59b55', '#a39c50'];

const HEATHER = ['#ffffff', '#fff2fa', '#f0e8ea'];

/** Larches: most of them light green, and here and there a golden one. */
const LARCH = ['#a3bb5c', '#93b058', '#aec063', '#9ab65e', '#edb23c'];
/** Alpine flowers: gentians, edelweiss, arnica and pinks. */
const ALPINE = ['#4f66d0', '#fbf8ee', '#f4b93a', '#ee8fb0'];

export const BIOMES: readonly Biome[] = [
  {
    name: 'Meadow', at: [0.52, 0.42], hill: 9, ground: ['#8fa544', '#6d9440'],
    water: ['#8fd0b4', '#1c6078'], banks: { cliffs: 0.5, gravel: 0.1, reeds: 1 },
    big: [p('leafy', 40, 0.8, 1.5, ['#8fae3f', '#a9b348', '#769c3c']), p('pine', 12, 0.8, 1.3), p('rock', 7, 0.4, 1.8), { ...p('birch', 200, 0.7, 1.15), grove: true }, p('oak', 0.4, 0.85, 1.05)],
    small: [p('tuft', 90, 0.6, 1.3, ['#a9bb4e', '#c9b551', '#87a745']), p('bloom', 45, 0.7, 1.2, ['#ffffff', '#ffd84f', '#f08a9a'])],
    herds: HERDS.meadow,
  },
  {
    name: 'Wild wood', at: [0.64, 0.68], hill: 13, ground: ['#466838', '#3a5832'], mist: 1.6,
    water: ['#7fae8a', '#1d4a4c'], banks: { cliffs: 0.45, gravel: 0.2, reeds: 0.9 },
    big: [
      { ...p('beech', 250, 0.8, 1.2, LEAVES), instead: p('lime', 0, 0.75, 1.2, LEAVES) }, p('lime', 48, 0.75, 1.15, LEAVES), p('copper', 3, 0.85, 1.15), { ...p('cherry', 45, 0.75, 1.1), edge: true },
      p('elder', 1.6, 0.85, 1.05), p('fallen', 3, 0.7, 1.1), p('rock', 5, 0.5, 1.7),
    ],
    small: [p('fern', 80, 0.7, 1.5), p('tuft', 90, 0.7, 1.3, ['#4f7a3a', '#5d8842', '#446e36']), p('foxglove', 11, 0.8, 1.2), p('bloom', 14, 0.7, 1.1, ['#f6f1e4', '#b9a4ea'])],
    clearings: { size: 95, level: -0.3 },
    herds: HERDS.wild,
  },
  {
    name: 'Pine forest', at: [0.32, 0.7], hill: 18, ground: ['#55733f', '#456339'], mist: 1.6, north: 0.3,
    water: ['#7fa8a0', '#17405c'], banks: { cliffs: 0.8, gravel: 0.75, reeds: 0.55 },
    big: [
      { ...p('spruce', 205, 0.7, 1.2, LEAVES), company: 2 }, p('pine', 40, 0.9, 1.6), { ...p('spruce', 45, 0.35, 0.55), edge: true }, { ...p('scots', 36, 0.8, 1.1), rise: true }, p('scots', 3, 0.85, 1.1),
      p('leafy', 5, 0.8, 1.2, ['#8fa544']), p('boulder', 13, 0.5, 2.1),
    ],
    small: [{ ...p('blueberry', 95, 0.7, 1.4, ['#ffffff', '#dfeccf', '#eef2d4']), company: 2 }, p('tuft', 85, 0.6, 1.2, ['#6f9148', '#87a745', '#5d8842']), p('fern', 22, 0.6, 1.1)],
    clearings: { size: 85, level: -0.28 },
    herds: HERDS.pine,
  },
  {
    name: 'Heath', at: [0.33, 0.3], hill: 16, ground: ['#956a83', '#77704c'], mist: 1.3,
    water: ['#a89a6c', '#2f3c40'], banks: { cliffs: 1, gravel: 0.6, reeds: 0.35 },
    // blooming heather, old heather and golden grass
    patches: { size: 190, levels: [0.02, -0.3], grounds: [['#8a6581', '#7a5774'], ['#77704d', '#676242'], ['#ab9a5b', '#998d51']] },
    big: [{ ...p('gorse', 150, 0.6, 1.25), grove: true }, p('gorse', 5, 0.6, 1.1), { ...p('granite', 45, 0.5, 2.2), rise: true }, p('granite', 9, 0.4, 1.5), { ...p('graniteStack', 5, 0.7, 1.35), rise: true }, { ...p('windPine', 6, 0.75, 1.1), rise: true, leans: true }],
    small: [{ ...p('heather', 240, 1, 1), by: [
      { ...p('heather', 0, 0.8, 1.5, HEATHER), company: 9 }, { ...p('oldHeather', 0, 0.7, 1.35, HEATHER), company: 7 }, { ...p('tuft', 0, 0.8, 1.6, ['#c9b568', '#b9a658', '#d6c27a']), company: 9 },
    ] }],
    herds: HERDS.heath,
  },
  {
    // Central Asian: wide and almost bare, with a patch of plants here and there
    name: 'Dry steppe', at: [0.82, 0.26], hill: 7, ground: ['#c7b06f', '#bca264'],
    water: ['#a8e4cc', '#1b7f90'], banks: { cliffs: 0.75, gravel: 0.1, reeds: 0.3 },
    // feather grass, short golden grass, grey-green grass and stony ground
    patches: { size: 330, levels: [0.42, -0.05, -0.38], grounds: [['#cfc28f', '#c5b681'], ['#c7b06f', '#bca264'], ['#aaa571', '#9f9b67'], ['#b89b72', '#ab8c65']] },
    big: [{ ...p('saxaul', 75, 0.75, 1.2, LEAVES), grove: true }, p('elm', 0.14, 0.85, 1.1), p('slab', 1.8, 0.5, 1.7)],
    small: [
      { ...p('featherGrass', 165, 1, 1), by: [{ ...p('featherGrass', 0, 1.1, 2, ['#ffffff', '#f6f0e2', '#fff8e6']), company: 12, leans: true }, null, null, null] },
      { ...p('wormwood', 45, 0.9, 1.8, ['#ffffff', '#f0f2e4']), grove: true, company: 11 }, p('tuft', 18, 0.7, 1.3, ['#d9c47c', '#c9b872', '#bdb27a']),
    ],
    herds: HERDS.steppe,
  },
  {
    // bare and empty, at the user's wish: every single thing in it stands out
    name: 'Snowfield', at: [0.1, 0.5], hill: 12, ground: ['#d3d9dd', '#c5d0d7'], north: 1, herdShare: 0.12,
    water: ['#b4dde4', '#2a6a8e'], banks: { cliffs: 0.7, gravel: 0.8, reeds: 0 },
    // the few places with trees, fresh snow, snow packed by the wind, and stony ground blown free
    patches: { size: 380, levels: [0.42, -0.02, -0.62], // not quite white, or the noon sun would leave no shades in it
      grounds: [['#d3d9dd', '#c5d0d7'], ['#d3d9dd', '#c5d0d7'], ['#b3c7d4', '#a3bccc'], ['#a5a4a2', '#918f8c']] },
    big: [
      { ...p('snowpine', 34, 1, 1), grove: true, by: [{ ...p('snowpine', 0, 0.7, 1.4), grove: true }, null, null, null] }, p('dead', 0.12, 0.7, 1.2),
      { ...p('rock', 14, 1, 1), by: [null, null, null, p('rock', 0, 0.4, 1.7)] }, p('rock', 0.35, 0.5, 1.8), p('iceBlock', 0.45, 0.5, 1.5),
    ],
    small: [{ ...p('tuft', 24, 1, 1), by: [null, null, null, p('tuft', 0, 0.5, 0.9, ['#c9bd98', '#b8ad8c'])] }],
    herds: HERDS.snow,
  },
  {
    // green below and harsh on top, at the user's wish
    name: 'Mountains', at: null, hill: 14, ground: ['#87a04a', '#769142'], north: 1,
    water: ['#8fdcd2', '#1f748e'], banks: { cliffs: 1, gravel: 1, reeds: 0.1 },
    // bare rock and moss, broken stone, high meadows, and the wooded foot
    patches: { size: 90, byHeight: true, levels: [-18, -42, -80], grounds: [['#858779', '#76796a'], ['#a09a8f', '#8d877d'], ['#87994d', '#768a45'], ['#73913f', '#618039']] },
    big: [
      { ...p('larch', 150, 1, 1), grove: true, by: [null, null, null, { ...p('larch', 0, 0.75, 1.2, LARCH), grove: true }] }, { ...p('larch', 30, 1, 1), by: [null, null, p('larch', 0, 0.5, 0.9, LARCH), p('larch', 0, 0.7, 1.1, LARCH)] },
      { ...p('pine', 55, 1, 1), by: [null, null, null, p('pine', 0, 0.8, 1.4)] }, { ...p('dwarfPine', 80, 1, 1), by: [null, p('dwarfPine', 0, 0.5, 0.9), { ...p('dwarfPine', 0, 0.7, 1.35), grove: true }, null] },
      { ...p('rock', 52, 1, 1), by: [p('rock', 0, 0.7, 3), { ...p('rock', 0, 0.35, 1.5), company: 2 }, null, null] }, p('rock', 5, 0.5, 2.2), { ...p('boulder', 6, 1, 1), by: [null, null, p('boulder', 0, 0.5, 1.6), p('boulder', 0, 0.5, 1.9)] },
    ],
    small: [
      { ...p('alpenrose', 45, 1, 1), by: [null, null, { ...p('alpenrose', 0, 0.7, 1.4, ['#ffffff', '#ffe9ee', '#f4ecd8']), company: 3 }, null] },
      { ...p('tuft', 95, 1, 1), by: [null, p('tuft', 0, 0.5, 0.9, ['#a9a56a', '#b5ad78']), p('tuft', 0, 0.6, 1.1, ['#a0ad58', '#b2b266', '#8fa24c']), p('tuft', 0, 0.7, 1.3, ['#8fa84a', '#a3b256', '#7f9a45'])] },
      { ...p('bloom', 45, 1, 1), by: [null, null, p('bloom', 0, 0.7, 1.2, ALPINE), p('bloom', 0, 0.7, 1.2, ALPINE)] }, { ...p('fern', 16, 1, 1), by: [null, null, null, p('fern', 0, 0.6, 1.1)] },
    ],
    herds: HERDS.mountain,
  },
];

/** Mountains and the marsh are also placed by the land itself, see sim/land.ts. */
export const MOUNTAINS = BIOMES.findIndex((b) => !b.at);

/** Fields of flowers in the meadows, and in the high ones of the Mountains, at most one per map cell. See sim/flowers.ts. */
export const FLOWER_FIELDS = {
  cell: 520,
  /** Share of the cells in a meadow that hold one. */
  share: 0.6,
  radius: [34, 78],
  /** Flowers on a square metre at the thickest places, and how large. */
  per: 0.5,
  size: [0.9, 1.6],
  /** How much of the flowers' colour shows in the ground, so that a field is seen from afar. */
  tint: 0.34,
  /** One of these for each field: poppies, cornflowers, daisies, buttercups. */
  colors: [['#e2574c', '#d94a3f', '#ea6a55'], ['#5f74d6', '#7d86d8', '#4f66c8'], ['#f6f1e4', '#fbf8ee', '#f4e6a8'], ['#f4c64a', '#f7d565', '#eab63c']],
  /** The same for the high meadows of the Mountains: alpine roses, gentians, edelweiss, arnica. */
  alpine: [['#e06a92', '#ee8fb0', '#d4557f'], ['#4f66d0', '#6b7ee0', '#3f55ba'], ['#f3f1e6', '#fbf8ee', '#e6e6d2'], ['#f0ab35', '#f7c04c', '#e39a2c']],
} as const;

/** Small biomes are dropped into the large ones, at most one per map cell of this size. */
export const SITE_CELL = 900;

export interface Site {
  name: string;
  /** Share of map cells that hold one, in dry land and in wet land. All shares together must stay below 1, or the last ones get only what is left. */
  share: readonly [dry: number, wet: number];
  /** Part of that share left where no river or large lake is near, and on hills and near mountains. */
  inland: number;
  upland: number;
  radius: readonly [number, number];
  /** Where the full effect ends, as a part of the radius. */
  edge: number;
  /** The land is lowered to floor + ripple * noise. */
  floor: number;
  ripple: number;
  /** Strength from which the place carries this name. */
  nameFrom: number;
  /** Ground colour, and plants and animals that replace those of the large biome. */
  ground?: string;
  cover?: Cover;
  /** Its water is darker than that of lakes, or bright turquoise. */
  dark?: boolean;
  bright?: boolean;
  /** Its floor is ice: clear, clouded, and with snow blown over it. */
  ice?: readonly [clear: string, clouded: string, snowy: string];
  /** Splits it into patches with a ground of their own, instead of one colour, and dark mud along the water. */
  patches?: Patches;
  mud?: string;
  /** Mist over it is this many times as thick as over lakes, whatever the land around it. */
  mist?: number;
  /** Colours of the ground by its height, from the lowest up. Each holds up to this height, metres. */
  rings?: readonly (readonly [upTo: number, color: string])[];
  /** Steam that rises from its middle: its colour and how thick it is. */
  steam?: { color: string; thick: number };
  /** Only in this large biome. */
  home?: string;
  /** Not in this one. */
  notIn?: string;
  /** Plants around its middle. */
  gardens?: readonly Garden[];
}

export const SITES: readonly Site[] = [
  { name: 'Pond', notIn: 'Snowfield', share: [0.08, 0.29], inland: 1, upland: 0.15, radius: [70, 170], edge: 0.5, floor: -7, ripple: 0, nameFrom: 0.6 },
  {
    name: 'Marsh', notIn: 'Snowfield', share: [0.02, 0.7], inland: 0.12, upland: 0.1, radius: [190, 430], edge: 0.65, floor: 0, ripple: 0, nameFrom: 0.5,
    ground: '#7a8046', mist: 2.4, mud: '#4f4937',
    // gold reed beds, green wet meadow, and open ground with a few reeds
    patches: { size: 170, levels: [0.04, -0.3], grounds: [['#b09a4e', '#9f8d47'], ['#7f9c46', '#6c8a3e'], ['#7a7a48', '#6c6d40']] },
    cover: {
      big: [
        { ...p('dead', 40, 1.1, 2.1), grove: true, between: [-1.3, 0.9] }, { ...p('willow', 9, 0.8, 1.15, LEAVES), between: [1.05, 9] },
        { ...p('shrub', 12, 0.6, 1.2, ['#6f7f45', '#7d8a48']), between: [0.5, 9] },
      ],
      small: [
        { ...p('reed', 125, 1, 1), by: [
          { ...p('reedBed', 0, 0.95, 1.5, REEDS), company: 13, between: [-0.7, 1.6] }, { ...p('reed', 0, 0.8, 1.3, REEDS), between: [-0.6, 0.2] }, { ...p('reed', 0, 0.8, 1.3, REEDS), company: 1, between: [-0.6, 0.5] },
        ] },
        { ...p('tuft', 60, 1, 1), by: [null, { ...p('tuft', 0, 0.8, 1.5, ['#8fb04a', '#a2bb56', '#7f9f42']), company: 5, between: [0.1, 9] }, { ...p('tuft', 0, 0.6, 1.1, ['#8f8f4e', '#9d9450']), between: [0.2, 9] }] },
        { ...p('bloom', 22, 1, 1), by: [null, { ...p('bloom', 0, 1.2, 1.9, ['#f4cf3a', '#f7dc62', '#eebd2c']), company: 4, between: [-0.1, 1.1] }, null] }, // yellow irises
        { ...p('lily', 26, 0.9, 1.6), company: 3, between: [-1.6, -0.8] },
      ],
      lowest: -1.6,
      herds: HERDS.marsh,
    },
  },
  { // a dark pool at the bottom of a hollow, about 40 m wide
    name: 'Forest pool', home: 'Wild wood', dark: true, share: [0.5, 0.5], inland: 1, upland: 0.2, radius: [34, 46], edge: 0.3, floor: -1.8, ripple: 0, nameFrom: 0.6,
    ground: '#38532f',
    cover: { big: [p('rock', 14, 0.6, 1.5), p('fallen', 26, 0.8, 1.1), p('cherry', 20, 0.8, 1.1)], small: [], herds: HERDS.pool },
    gardens: [
      { kind: 'lily', per: 0.07, from: 0, to: 18, size: [0.8, 1.4], tints: ['#ffffff'], height: [-3, -0.7], ragged: 14 },
      { kind: 'reed', per: 0.5, from: 0, to: 26, size: [0.7, 1.2], tints: ['#7d9448', '#6d8a40'], height: [-0.7, 0.25], ragged: 26 },
      { kind: 'fern', per: 0.16, from: 0, to: 34, size: [0.8, 1.6], tints: ['#ffffff'], height: [0.5, 9] },
      { kind: 'foxglove', per: 0.02, from: 0, to: 34, size: [0.8, 1.2], tints: ['#ffffff'], height: [0.7, 9] },
    ],
  },
  { // open wet ground with several dark pools
    name: 'Forest bog', home: 'Pine forest', dark: true, share: [0.5, 0.5], inland: 1, upland: 0.3, radius: [65, 110], edge: 0.5, floor: 0.4, ripple: 1.9, nameFrom: 0.6,
    ground: '#7f8446',
    cover: { big: [p('bogpine', 75, 0.75, 1.2), p('dead', 7, 0.6, 1)], small: [p('shrub', 30, 0.4, 0.8, ['#8a7a45', '#7f8446'])], lowest: 0.2, herds: HERDS.bog },
    gardens: [
      { kind: 'cotton', per: 0.035, from: 0, to: 110, size: [0.7, 1.3], tints: ['#ffffff'], height: [0.12, 1.9], ragged: 30 },
      { kind: 'tuft', per: 0.06, from: 0, to: 110, size: [0.8, 1.4], tints: ['#a39a50', '#8f9148', '#b08a4c'], height: [0.08, 1.9], ragged: 20 },
    ],
  },
  { // a green hollow with a dark pool, out of the wind
    name: 'Birch dell', home: 'Heath', dark: true, share: [0.42, 0.42], inland: 1, upland: 0.4, radius: [60, 74], edge: 0.18, floor: -1.2, ripple: 0, nameFrom: 0.6,
    ground: '#66833f',
    cover: { big: [p('birch', 150, 0.7, 1.05), p('rowan', 42, 0.8, 1.15), p('granite', 24, 0.5, 1.3)], small: [], lowest: 0.5, herds: HERDS.dell },
    gardens: [
      { kind: 'reed', per: 0.4, from: 0, to: 36, size: [0.7, 1.2], tints: ['#7d9448', '#8f9a50'], height: [-0.7, 0.25], ragged: 26 },
      { kind: 'fern', per: 0.05, from: 0, to: 58, size: [0.7, 1.4], tints: ['#ffffff'], height: [0.5, 9] },
      { kind: 'tuft', per: 0.16, from: 0, to: 62, size: [0.8, 1.4], tints: ['#87a745', '#769c3c', '#a9bb4e'], height: [0.3, 9] },
    ],
  },
  { // shallow water that dries at its edges and leaves a white rim
    name: 'Salt lake', home: 'Dry steppe', share: [0.34, 0.34], inland: 1, upland: 0.3, radius: [80, 150], edge: 0.35, floor: -0.55, ripple: 0, nameFrom: 0.5,
    ground: '#ece6d8',
    cover: { big: [], small: [], herds: HERDS.salt },
  },
  { // firm, level ice a little above the water: the balloon can land on it
    name: 'Frozen lake', home: 'Snowfield', share: [0.5, 0.5], inland: 1, upland: 0.45, radius: [70, 150], edge: 0.55, floor: 0.8, ripple: 0, nameFrom: 0.6,
    ice: ['#6a9fbd', '#86b3ca', '#c3d0d7'],
    cover: { big: [], small: [], herds: HERDS.ice },
    gardens: [{ kind: 'crack', per: 0.0016, from: 0, to: 150, size: [0.7, 1.7], tints: ['#ffffff', '#ffffff', '#7fb0cc'], height: [0.78, 0.86] }],
  },
  { // a warm pool with coloured rims and steam to be seen from afar
    name: 'Hot spring', home: 'Snowfield', bright: true, share: [0.05, 0.05], inland: 1, upland: 0.6, radius: [44, 58], edge: 0.12, floor: -1.6, ripple: 0, nameFrom: 0.4,
    rings: [[-0.7, '#4fc4bf'], [0.1, '#e9d27a'], [0.9, '#d9873f'], [1.9, '#b4603a'], [5, '#8f8074']], steam: { color: '#ffffff', thick: 1 },
    cover: { big: [p('rock', 16, 0.4, 1.1)], small: [], lowest: 1.2, herds: HERDS.hotSpring },
  },
];

export const MARSH = SITES.findIndex((s) => s.name === 'Marsh');
