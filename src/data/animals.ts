export type BodyKind = 'deer' | 'crane' | 'stork' | 'horse' | 'sheep' | 'hare' | 'boar' | 'fox' | 'bear' | 'tortoise' | 'tree' | 'antlered'
  | 'pony' | 'cattle' | 'blackGrouse' | 'squirrel' | 'pooka' | 'moose' | 'wolf' | 'grouse' | 'mossback' | 'northernWolf'
  | 'bustard' | 'viper' | 'windHorse' | 'centaur' | 'serpent';

export interface Species {
  name: string;
  body: BodyKind;
  coat?: string;
  /** Second colour: mane of a horse or pony, head and legs of a sheep, nose of a moose, back of a wolf, hanging hair of cattle. */
  dark?: string;
  /** Third colour: belly and legs of a wolf, light strands of ponies and cattle. */
  pale?: string;
  /** At 1, a deer's back is 1.75 m high, and a crane stands 2.7 m tall. See scale.ts for what else is how large. */
  size: number;
  antlers?: boolean;
  /** Spots of a fawn, stripes of a piglet, white blaze and socks of a horse; a calf among moose and cattle, a hen among black grouse. */
  marked?: boolean;
  /** Its marks shine at night, with a soft light of this colour around it. */
  glows?: string;
  /** Strength of that light. Without it 1. */
  shine?: number;
  /** The light is only this large and sits at its eyes, metres. */
  eyeLight?: number;
  /** Lowest ground it walks on; below 0 it wades. */
  lowest: number;
  walk: number;
  run: number;
  /** Flees through the air: how high above the ground, and how close the balloon may come, along the ground and in height. */
  flies?: { high: number; shy: number; below: number };
  /** Dives into its burrow, and how close the balloon may come, along the ground and in height. */
  digs?: { shy: number; below: number };
  /** Now and then the whole herd gallops, without being scared. */
  gallops?: boolean;
  /** Does not flee, only steps aside when the balloon is about to touch it. */
  bold?: boolean;
  /** Length of a body that follows its head along the same path, metres. */
  long?: number;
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
const moose = { body: 'moose', lowest: -0.6, walk: 1.2, run: 8 } as const;
const pony = { body: 'pony', lowest: 0.7, walk: 1.3, run: 10, gallops: true } as const;
const cattle = { body: 'cattle', lowest: 0.3, walk: 0.9, run: 6 } as const;
const grouse = { body: 'blackGrouse', size: 1, lowest: 0.7, walk: 0.7, run: 12, flies: { high: 13, shy: 40, below: 32 } } as const;
const wolf = { body: 'wolf', lowest: 0.5, walk: 1.7, run: 11 } as const;
const centaur = { body: 'centaur', size: 1, lowest: 0.7, walk: 1.5, run: 11, gallops: true, bold: true } as const;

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
  mooseBull: { ...moose, name: 'Moose bull', coat: '#5e4436', dark: '#3d2e29', size: 1, antlers: true },
  mooseCow: { ...moose, name: 'Moose cow', coat: '#6d5040', dark: '#3d2e29', size: 0.95 },
  mooseCalf: { ...moose, name: 'Moose calf', coat: '#9a6844', dark: '#6b4a35', size: 0.55, marked: true },
  wolf: { ...wolf, name: 'Wolf', coat: '#8b8580', dark: '#4f4c50', pale: '#d9d0c2', size: 1 },
  darkWolf: { ...wolf, name: 'Dark wolf', coat: '#55515a', dark: '#35333b', pale: '#8f8a90', size: 1 },
  capercaillie: { name: 'Capercaillie', body: 'grouse', size: 1, lowest: 0.7, walk: 0.7, run: 12, flies: { high: 17, shy: 42, below: 34 } },
  mossback: { name: 'Mossback', body: 'mossback', size: 3.4, lowest: 1.5, walk: 1.3, run: 1.3, room: 6, top: 13.5 },
  northernWolf: { name: 'Northern wolf', body: 'northernWolf', size: 4.6, glows: '#6fe6c0', shine: 0.4, lowest: 1.5, walk: 1.9, run: 1.9, room: 6, top: 9.5 },
  duncoat: { ...pony, name: 'Dun pony', coat: '#b79a72', dark: '#4c3c33', pale: '#80664f', size: 0.96 },
  chestnut: { ...pony, name: 'Chestnut pony', coat: '#7b4a34', dark: '#d9bd8c', pale: '#efdcb4', size: 1 },
  darkPony: { ...pony, name: 'Dark pony', coat: '#54463f', dark: '#2b2527', pale: '#6e5d52', size: 1 },
  ponyFoal: { ...pony, name: 'Pony foal', coat: '#93614a', dark: '#e2cba0', pale: '#f1e2c2', size: 0.6 },
  redCow: { ...cattle, name: 'Long-haired cow', coat: '#b0602f', dark: '#8d4825', pale: '#ca7d42', size: 1 },
  darkCow: { ...cattle, name: 'Dark long-haired cow', coat: '#8d4a28', dark: '#6b361f', pale: '#a96337', size: 0.96 },
  cowCalf: { ...cattle, name: 'Long-haired calf', coat: '#cf8a4e', dark: '#b06d38', pale: '#e2a566', size: 0.6, marked: true },
  blackcock: { ...grouse, name: 'Black grouse' },
  greyhen: { ...grouse, name: 'Black grouse hen', marked: true },
  squirrel: { name: 'Ground squirrel', body: 'squirrel', size: 1, lowest: 0.9, walk: 1.1, run: 7, digs: { shy: 38, below: 30 } },
  pooka: { name: 'Pooka', body: 'pooka', size: 1, glows: '#ffb530', eyeLight: 0.42, lowest: 0.7, walk: 1.5, run: 13 },
  bustard: { name: 'Great bustard', body: 'bustard', size: 1, lowest: 0.7, walk: 0.8, run: 13, flies: { high: 14, shy: 48, below: 36 } },
  viper: { name: 'Steppe viper', body: 'viper', size: 1, lowest: 0.7, walk: 0.7, run: 2.6 },
  windHorse: { ...horse, name: 'Wind horse', body: 'windHorse', size: 1.25, run: 13 },
  centaur: { ...centaur, name: 'Centaurs' },
  centaurArcher: { ...centaur, name: 'Centaur archer' },
  centaurElder: { ...centaur, name: 'Old centaur', size: 1.04 },
  centaurGuard: { ...centaur, name: 'Centaur guard' },
  centaurYoung: { ...centaur, name: 'Young centaur', size: 0.62 },
  serpent: { name: 'Earth serpent', body: 'serpent', size: 1, lowest: 1.5, walk: 1.1, run: 1.1, long: 55, room: 3.5, top: 7 },
  moonHare: { name: 'Moon hare', body: 'hare', coat: '#6f7fa3', size: 5, glows: '#4fc3e8', lowest: 1.5, walk: 3.2, run: 3.2, room: 2, top: 4.5 },
};

/** Golden eagles circle in rising air: the share of circling birds that are eagles, by large biome. Elsewhere none are. */
export const EAGLES: Readonly<Record<string, number>> = { 'Dry steppe': 1, 'Meadow': 0.12, 'Wild wood': 0.12 };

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
  pine: [
    herd('Deer', 26, DEER.of),
    herd('Moose', 13, [['mooseBull', 1, 1]]),
    herd('Moose with calves', 13, [['mooseCow', 1, 1], ['mooseCalf', 1, 2]]),
    herd('Wolves', 26, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5]),
    herd('Capercaillies', 18, [['capercaillie', 2, 4]], [4.5, 20]),
    herd('Foxes', 14, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Bears', 8, [['bear', 1, 1], ['bearCub', 0, 2]]),
  ],
  heath: [
    herd('Large deer herd', 22, [['buck', 1, 2], ['doe', 3, 6], ['fawn', 1, 3]]),
    herd('Shaggy ponies', 19, [['chestnut', 1, 2], ['darkPony', 1, 2], ['duncoat', 0, 2], ['ponyFoal', 0, 2]]),
    herd('Long-haired cattle', 17, [['redCow', 2, 4], ['darkCow', 0, 2], ['cowCalf', 0, 2]]),
    herd('Black grouse', 15, [['blackcock', 1, 2], ['greyhen', 1, 3]], [4.5, 20]),
    herd('Ground squirrels', 15, [['squirrel', 4, 7]], [6, 19.5]),
    herd('Hares', 13, [['hare', 2, 4]]),
    herd('Foxes', 7, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Pooka among ponies', 1.2, [['chestnut', 1, 1], ['darkPony', 1, 2], ['duncoat', 1, 1], ['pooka', 1, 1]], [21, 4.5]),
  ],
  dell: [DEER, herd('Hares', 20, [['hare', 2, 4]]), herd('Foxes', 12, [['fox', 1, 2], ['foxCub', 0, 3]])],
  bog: [herd('Moose', 40, [['mooseBull', 1, 1]]), herd('Moose with calves', 35, [['mooseCow', 1, 1], ['mooseCalf', 1, 2]]), herd('Cranes', 25, [['crane', 2, 4]])],
  pool: [DEER],
  steppe: [
    herd('Antelopes', 30, [['antelope', 5, 10]]),
    herd('Steppe horses', 21, [['dun', 2, 4], ['bay', 2, 3], ['grey', 0, 2], ['foal', 0, 2]]),
    herd('Great bustards', 14, [['bustard', 2, 4]], [4.5, 20.5]),
    herd('Vipers', 11, [['viper', 1, 2]], [7, 20]),
    herd('Foxes', 9, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Wolves', 13, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5]),
    herd('Deer', 7, DEER.of),
    herd('Wind horse among horses', 2.5, [['windHorse', 1, 1], ['dun', 2, 3], ['bay', 1, 2], ['grey', 0, 1]], [4, 8]),
  ],
  salt: [herd('Cranes', 50, [['crane', 3, 6]]), herd('Steppe horses', 25, [['dun', 2, 4], ['bay', 2, 3], ['grey', 0, 2], ['foal', 0, 2]]), herd('Antelopes', 25, [['antelope', 4, 8]])],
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
  /** Share of the map cells that hold one, if not that of CFG.animals.giants: the legendary ones are rarer still. */
  share?: number;
  /** Not a giant but a herd of these, which lives like other herds but shows from as far as a giant. */
  herd?: readonly string[];
}

/** Very rare animals, seen from far away. At most one per map cell of CFG.animals.giants. */
export const GIANTS: readonly GiantKind[] = [
  { id: 'grovewalker', home: 'Meadow', hours: [6, 19], clear: false, wakes: 200 },
  { id: 'moonHare', home: 'Meadow', hours: [20.5, 4.5], clear: true, wakes: 90 },
  { id: 'livingTree', home: 'Wild wood', hours: [6, 19], clear: false, wakes: 140 },
  { id: 'antlered', home: 'Wild wood', hours: [20.5, 4.5], clear: false, wakes: 110 },
  { id: 'mossback', home: 'Pine forest', hours: [6, 19], clear: false, wakes: 140 },
  { id: 'northernWolf', home: 'Pine forest', hours: [20.5, 4.5], clear: true, wakes: 130 },
  { id: 'serpent', home: 'Dry steppe', hours: [6, 20], clear: false, wakes: 170, share: 0.35 },
  { id: 'centaur', home: 'Dry steppe', hours: [5.5, 20], clear: false, wakes: 0, share: 0.35, herd: ['centaur', 'centaurArcher', 'centaurElder', 'centaurYoung', 'centaurGuard', 'centaurArcher'] },
];
