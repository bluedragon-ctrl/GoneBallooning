export type BodyKind = 'deer' | 'crane' | 'stork' | 'horse' | 'sheep' | 'hare' | 'boar' | 'fox' | 'bear' | 'tortoise' | 'tree' | 'antlered';

export interface Species {
  name: string;
  body: BodyKind;
  coat?: string;
  /** Second colour: mane of a horse, head and legs of a sheep. */
  dark?: string;
  /** At 1, a deer's back is 1.75 m high, and a crane stands 2.7 m tall. See scale.ts for what else is how large. */
  size: number;
  antlers?: boolean;
  /** Spots of a fawn, stripes of a piglet, white blaze and socks of a horse. */
  marked?: boolean;
  /** Its marks shine at night, with a soft light of this colour around it. */
  glows?: string;
  /** Strength of that light. Without it 1. */
  shine?: number;
  /** Lowest ground it walks on; below 0 it wades. */
  lowest: number;
  walk: number;
  run: number;
  /** Now and then the whole herd gallops, without being scared. */
  gallops?: boolean;
  /** Giants only: metres around them that the balloon cannot enter, and their height. They never flee. */
  room?: number;
  top?: number;
}

const deer = { body: 'deer', lowest: 0.7, walk: 1.4, run: 9 } as const;
const horse = { body: 'horse', lowest: 0.7, walk: 1.5, run: 11, gallops: true } as const;
const sheep = { body: 'sheep', lowest: 0.7, walk: 0.8, run: 5 } as const;
const boar = { body: 'boar', lowest: 0.7, walk: 1.2, run: 8 } as const;
const fox = { body: 'fox', lowest: 0.7, walk: 1.5, run: 10 } as const;
const bear = { body: 'bear', lowest: -0.2, walk: 1.1, run: 7 } as const;

export const SPECIES: Readonly<Record<string, Species>> = {
  fawn: { ...deer, name: 'Fawn', coat: '#cf8a4e', size: 0.57, marked: true },
  buck: { ...deer, name: 'Buck', coat: '#a9643a', size: 1, antlers: true },
  doe: { ...deer, name: 'Doe', coat: '#bd7644', size: 0.88 },
  reindeer: { ...deer, name: 'Reindeer', coat: '#8d7f78', size: 0.93, antlers: true },
  antelope: { ...deer, name: 'Antelope', coat: '#d9a55c', size: 0.77 },
  whiteStag: { ...deer, name: 'White stag', coat: '#f3f0ea', size: 1.25, antlers: true },
  crane: { name: 'Crane', body: 'crane', size: 0.83, lowest: -0.35, walk: 1.4, run: 9 },
  stork: { name: 'Stork', body: 'stork', size: 0.85, lowest: 0.3, walk: 0.9, run: 7 },
  bay: { ...horse, name: 'Bay horse', coat: '#8d5434', dark: '#2e211d', marked: true, size: 1 },
  dun: { ...horse, name: 'Dun horse', coat: '#c9b18c', dark: '#4c3a30', size: 0.96 },
  grey: { ...horse, name: 'Grey horse', coat: '#b9b4b0', dark: '#ece8e2', size: 1.03 },
  foal: { ...horse, name: 'Foal', coat: '#a5683f', dark: '#3a2923', size: 0.62 },
  sheep: { ...sheep, name: 'Sheep', coat: '#f3ecdf', dark: '#40383a', size: 1 },
  darkSheep: { ...sheep, name: 'Dark sheep', coat: '#6b5648', dark: '#2f2625', size: 1 },
  lamb: { ...sheep, name: 'Lamb', coat: '#fbf6ea', dark: '#57494a', size: 0.6 },
  hare: { name: 'Hare', body: 'hare', coat: '#a8825c', size: 1, lowest: 0.7, walk: 2.4, run: 11 },
  boar: { ...boar, name: 'Wild boar', coat: '#5a4438', size: 1.05 },
  piglet: { ...boar, name: 'Piglet', coat: '#a5764c', size: 0.42, marked: true },
  grovewalker: { name: 'Grovewalker', body: 'tortoise', size: 1, lowest: 1.5, walk: 0.55, run: 0.55, room: 7, top: 6.4 },
  fox: { ...fox, name: 'Fox', coat: '#d06f34', size: 1 },
  foxCub: { ...fox, name: 'Fox cub', coat: '#d57c43', size: 0.55 },
  bear: { ...bear, name: 'Bear', coat: '#6b4a35', size: 1 },
  bearCub: { ...bear, name: 'Bear cub', coat: '#7d5840', size: 0.45 },
  livingTree: { name: 'Living tree', body: 'tree', size: 1, lowest: 1.5, walk: 0.9, run: 0.9, room: 4.5, top: 20 },
  antlered: { name: 'Old antlered one', body: 'antlered', coat: '#a08c68', size: 3.1, glows: '#7df0c8', shine: 0.3, lowest: 1.5, walk: 1.5, run: 1.5, room: 3, top: 11 },
  moonHare: { name: 'Moon hare', body: 'hare', coat: '#6f7fa3', size: 5, glows: '#4fc3e8', lowest: 1.5, walk: 3.2, run: 3.2, room: 2, top: 4.5 },
};

/** The part of the day in which something is met, in hours. May pass midnight. */
export type Hours = readonly [from: number, to: number];
export const within = ([from, to]: Hours, hour: number) => (from < to ? hour >= from && hour < to : hour >= from || hour < to);

export interface HerdKind {
  name: string;
  /** Chance compared with the other herds of the same land. */
  share: number;
  /** Species, and the least and most of them. */
  of: readonly (readonly [id: string, least: number, most: number])[];
  hours?: Hours;
}

const herd = (name: string, share: number, of: HerdKind['of'], hours?: Hours): HerdKind => ({ name, share, of, hours });
const DEER = herd('Deer', 30, [['buck', 1, 1], ['doe', 1, 3], ['fawn', 0, 2]]);

/** Which herds live in which land. Biomes and small biomes refer to these. */
export const HERDS = {
  meadow: [
    DEER,
    herd('Sheep', 26, [['sheep', 4, 8], ['darkSheep', 0, 1], ['lamb', 0, 3]]),
    herd('Hares', 24, [['hare', 2, 5]]),
    herd('Storks', 11, [['stork', 1, 3]], [5, 20.5]),
    herd('Wild horses', 9, [['bay', 1, 3], ['dun', 1, 2], ['grey', 0, 2], ['foal', 0, 1]]),
    herd('Wild boar', 9, [['boar', 1, 3], ['piglet', 0, 5]]),
    herd('White stag', 4, [['whiteStag', 1, 1]], [4.5, 8.5]),
  ],
  wood: [DEER],
  wild: [
    DEER,
    herd('Wild boar', 24, [['boar', 1, 3], ['piglet', 0, 5]]),
    herd('Foxes', 20, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Bears', 6, [['bear', 1, 1], ['bearCub', 0, 2]]),
    herd('White stag', 3, [['whiteStag', 1, 1]], [4.5, 8.5]),
  ],
  pool: [DEER],
  steppe: [herd('Antelopes', 1, [['antelope', 3, 6]])],
  snow: [herd('Reindeer', 1, [['reindeer', 3, 5]])],
  marsh: [herd('Cranes', 1, [['crane', 2, 4]])],
} satisfies Record<string, readonly HerdKind[]>;

export interface GiantKind {
  id: string;
  /** The large biome it lives in. */
  home: string;
  hours: Hours;
  /** Only under an open sky. */
  clear: boolean;
  /** Rests until the balloon is this close, metres. */
  wakes: number;
}

/** Very rare animals, seen from far away. At most one per map cell of CFG.animals.giants. */
export const GIANTS: readonly GiantKind[] = [
  { id: 'grovewalker', home: 'Meadow', hours: [6, 19], clear: false, wakes: 200 },
  { id: 'moonHare', home: 'Meadow', hours: [20.5, 4.5], clear: true, wakes: 90 },
  { id: 'livingTree', home: 'Wild wood', hours: [6, 19], clear: false, wakes: 140 },
  { id: 'antlered', home: 'Wild wood', hours: [20.5, 4.5], clear: false, wakes: 110 },
];
