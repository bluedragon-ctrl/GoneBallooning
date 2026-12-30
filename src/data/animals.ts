import type { BodyKind, Colors } from './coats';

export interface Species {
  name: string;
  body: BodyKind;
  /** Only what differs from the colours of its model in coats.ts. */
  colors?: Colors;
  /** Several looks of one species: how often each is met compared with the others, and what it changes of its colours. Each look costs draws of its own. */
  coats?: readonly (readonly [share: number, colors: Colors])[];
  /** At 1, a deer's back is 1.75 m high, and a crane stands 2.7 m tall. See scale.ts for what else is how large. */
  size: number;
  /** Smallest and largest, as shares of its size: each animal has its own. Without it all are the same. */
  sizes?: readonly [least: number, most: number] | undefined;
  /** Also the long tusks of a mammoth bull. */
  antlers?: boolean;
  /** Spots of a fawn, stripes of a piglet, white blaze and socks of a horse; a calf among moose, cattle, musk oxen and mammoths, a kid among chamois and ibex, a hen among black grouse; a swan with raised wings. */
  marked?: boolean;
  /** The upper half of a centaur: what is in its hand, a beard, and short hair. */
  rider?: { holds?: 'bow' | 'spear'; beard?: boolean; short?: boolean };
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
  flies?: { high: number; shy: number; below: number; /** All of the herd go up together and fly the same way. */ flock?: boolean; /** How fast it beats its wings. Without it 20. */ beats?: number; /** Metres per second, where that is not `run`. */ speed?: number };
  /** Dives into its burrow, and how close the balloon may come, along the ground and in height. */
  digs?: { shy: number; below: number };
  /** Slips into the nearest water and dives, and how close the balloon may come, along the ground and in height. */
  dives?: { shy: number; below: number };
  /** Giants only: takes off as the balloon comes near, circles around it this far away and this much higher, and glides home. It never touches it. */
  soars?: { round: number; high: number };
  /** Lives on the water: `lowest` is then the highest ground under it, and it swims instead of walking. */
  swims?: boolean;
  /** Giant fish: swims this many metres below the surface. The balloon floats over it. */
  deep?: number;
  /** How its herds move from place to place, if they do. The first animal of a herd decides for all. */
  travels?: Travels;
  /** What it does around the place it is bound to: its burrow, or its part of the shore. */
  outings?: Outings;
  /** How its flock flies from place to place by itself, unless one of them cannot fly. It needs `flies` and `travels` too. */
  flights?: Flights;
  /** Now and then the whole herd gallops, without being scared. */
  gallops?: boolean;
  /** Does not flee, only steps aside when the balloon is about to touch it. */
  bold?: boolean;
  /** Length of a body that follows its head along the same path, metres. */
  long?: number;
  /** Giants and mammoths only: metres around them that the balloon cannot enter, and their height. They never flee. */
  room?: number;
  top?: number;
}

/** A herd stays at a place for a while, then goes to another one. How: src/sim/travels.ts. */
export interface Travels {
  /** Least and most seconds it stays. */
  stays: readonly [number, number];
  /** Least and most metres it goes; shorter where it finds no such place. */
  far: readonly [number, number];
  /** How fast, as a share of its walk. Without it 1. */
  pace?: number;
  /** One behind the other. Without it in a loose group. */
  file?: boolean;
  /** Metres from one animal to the next. */
  gap: number;
  /** Goes in dashes: seconds it runs, and seconds it sits and looks. */
  dashes?: readonly [number, number];
  /** Keeps to where water and land meet. */
  shore?: boolean;
  /** Lies still while it stays. */
  still?: boolean;
}

/** Bound to a place, it goes into its burrow or the water now and then. How: src/sim/outings.ts. */
export interface Outings {
  /** Least and most seconds from one outing to the next. */
  every: readonly [number, number];
  /** Seconds it stays in the burrow, or under water where it comes up. */
  stays: readonly [number, number];
  /** Those with a burrow: seconds it stands guard. */
  guards?: readonly [number, number];
  /** Those that dive: how far it swims out, metres, how fast, and how many places it swims to. */
  far?: number;
  swims?: number;
  dives?: readonly [number, number];
}

/** Now and then the whole flock flies to another place, and back to its roost for the night. How: src/sim/flights.ts. */
export interface Flights {
  /** Least and most seconds from one flight to the next. */
  every: readonly [number, number];
  /** Least and most metres it goes, and how high above the highest land on the way. */
  far: readonly [number, number];
  high: readonly [number, number];
  /** Behind the first one: in two arms as geese do (formation.ts), all to one side, or without order; and metres from one bird to the next. */
  form: 'wedge' | 'line' | 'loose';
  gap: number;
  /** Where to, if not to another water with such birds: to land where such herds live, or to any bank. */
  to?: 'land' | 'bank';
  /** Share of the way that it holds its wings still. */
  glides?: number;
}

/** Hours in which flocks fly about. After that they return to their roosts. */
export const FLIES_BY: Hours = [5.5, 19];

/** Share of the herds that are on their way when they are first met. */
export const ON_THEIR_WAY = 0.35;

/** Seconds are the same for all that go about as often. */
const OFTEN = [40, 110] as const, USUAL = [60, 180] as const, SELDOM = [140, 300] as const;
const ONE_BY_ONE: Travels = { stays: USUAL, far: [80, 250], file: true, gap: 3.6 };
const TOGETHER: Travels = { stays: USUAL, far: [80, 250], pace: 1.15, gap: 3.6 };
const PROWL: Travels = { stays: OFTEN, far: [150, 340], pace: 1.7, file: true, gap: 3.2 };
const STROLL: Travels = { stays: USUAL, far: [25, 70], gap: 2.2 };
const AFLOAT: Travels = { stays: OFTEN, far: [40, 140], gap: 1.9, shore: true };

const BURROW: Outings = { every: [15, 50], stays: [6, 20], guards: [14, 35] };

/** Grown animals of one kind differ this much. Giants, vipers and the one-of-a-kind animals do not. */
const SIZES = [0.92, 1.08] as const;
const deer = { body: 'deer', sizes: SIZES, lowest: 0.7, walk: 1.4, run: 9, travels: ONE_BY_ONE } as const;
const horse = { body: 'horse', sizes: SIZES, lowest: 0.7, walk: 1.5, run: 11, gallops: true, travels: TOGETHER } as const;
const sheep = { body: 'sheep', sizes: SIZES, lowest: 0.7, walk: 0.8, run: 5, travels: { stays: USUAL, far: [40, 110], gap: 2 } } as const;
const hare = { body: 'hare', size: 1, sizes: SIZES, lowest: 0.7, walk: 2.4, run: 11, travels: { stays: OFTEN, far: [50, 150], pace: 2, gap: 3.5, dashes: [2.2, 2.6] } } as const;
const boar = { body: 'boar', sizes: SIZES, lowest: 0.2, walk: 1.2, run: 8, travels: { ...ONE_BY_ONE, pace: 1.3, gap: 2.6 } } as const;
const fox = { body: 'fox', sizes: SIZES, lowest: 0.7, walk: 1.5, run: 10, travels: PROWL } as const;
const bear = { body: 'bear', sizes: SIZES, lowest: -0.2, walk: 1.1, run: 7, travels: { ...ONE_BY_ONE, pace: 1.2 } } as const;
const moose = { body: 'moose', sizes: SIZES, lowest: -0.6, walk: 1.2, run: 8, travels: { ...ONE_BY_ONE, gap: 4.5 } } as const;
const pony = { body: 'pony', sizes: SIZES, lowest: 0.7, walk: 1.3, run: 10, gallops: true, travels: TOGETHER } as const;
const cattle = { body: 'cattle', sizes: SIZES, lowest: 0.3, walk: 0.9, run: 6, travels: { stays: SELDOM, far: [30, 90], gap: 4 } } as const;
const grouse = { body: 'blackGrouse', size: 1, sizes: SIZES, lowest: 0.7, walk: 0.7, run: 12, flies: { high: 13, shy: 40, below: 32 }, travels: STROLL } as const;
const wolf = { body: 'wolf', sizes: SIZES, lowest: 0.5, walk: 1.7, run: 11, travels: PROWL } as const;
const centaur = { body: 'centaur', size: 1, sizes: SIZES, lowest: 0.7, walk: 1.5, run: 11, gallops: true, bold: true } as const;

const muskOx = { body: 'muskOx', sizes: SIZES, lowest: 0.7, walk: 0.9, run: 7, travels: { stays: SELDOM, far: [40, 120], gap: 3.4 } } as const;
const mammoth = { body: 'mammoth', sizes: SIZES, lowest: 0.7, walk: 1.1, run: 5, bold: true } as const;

const duck = { body: 'duck', size: 1, sizes: SIZES, swims: true, lowest: -0.3, walk: 0.6, run: 12, flies: { high: 16, shy: 45, below: 34 }, travels: AFLOAT, flights: { every: [90, 240], far: [120, 420], high: [22, 34], form: 'loose', gap: 3 } } as const;

const goose = { body: 'goose', size: 1, sizes: SIZES, lowest: 0.15, walk: 0.7, run: 13, flies: { high: 24, shy: 55, below: 40, flock: true, beats: 12 }, travels: { ...AFLOAT, stays: USUAL, far: [25, 80] }, flights: { every: [110, 280], far: [180, 560], high: [30, 48], form: 'wedge', gap: 3.4 } } as const;
/** Its young cannot fly, so a family stays on its water. */
const swan = { body: 'swan', size: 1, sizes: SIZES, swims: true, lowest: -0.45, walk: 0.7, run: 2.8, travels: { ...AFLOAT, file: true, gap: 2.4 } } as const;
const SWAN_FLIES = { flies: { high: 14, shy: 26, below: 18, flock: true, beats: 8, speed: 13 }, flights: { every: [180, 400], far: [220, 700], high: [20, 34], form: 'line', gap: 4.2 } } as const;
const crane = {
  body: 'crane', lowest: -0.35, run: 9, travels: { ...STROLL, far: [40, 120], gap: 3.4 },
  flies: { high: 20, shy: 38, below: 28, flock: true, beats: 7, speed: 12 }, flights: { every: [140, 320], far: [150, 450], high: [26, 42], form: 'wedge', gap: 4.4, to: 'land', glides: 0.25 },
} as const;
const otter = { body: 'otter', size: 1.1, sizes: SIZES, lowest: 0.1, walk: 1.3, run: 6, dives: { shy: 34, below: 28 }, outings: { every: [20, 60], stays: [1, 4], far: 18, swims: 2, dives: [2, 5] } } as const;
const seal = { body: 'seal', sizes: SIZES, lowest: 0.1, walk: 0.5, run: 3.4, dives: { shy: 36, below: 28 }, outings: { every: [40, 110], stays: [2, 7], far: 24, swims: 2.2, dives: [2, 5] } } as const;

const chamois = { body: 'chamois', sizes: SIZES, lowest: 0.7, walk: 1.3, run: 10, travels: ONE_BY_ONE } as const;
const ibex = { body: 'ibex', sizes: SIZES, lowest: 0.7, walk: 1.1, run: 8, travels: ONE_BY_ONE } as const;
const hen = { body: 'snowGrouse', size: 0.72, sizes: SIZES, lowest: 0.7, walk: 0.6, run: 3.4, flies: { high: 0.9, shy: 18, below: 16 } } as const, HEN = { bill: '#e0b04a', legs: '#e0b04a', feet: '#d9a441' };
const DOE = { coat: '#ac8a66', belly: '#e6d5b6', dark: '#6a5040', horns: '#97816a' };

export const SPECIES: Readonly<Record<string, Species>> = {
  fawn: { ...deer, name: 'Fawn', colors: { coat: '#cf8a4e' }, size: 0.57, marked: true },
  buck: { ...deer, name: 'Buck', size: 1, antlers: true },
  doe: { ...deer, name: 'Doe', colors: { coat: '#bd7644' }, size: 0.88 },
  reindeer: { ...deer, name: 'Reindeer', colors: { coat: '#8d7f78' }, size: 0.93, antlers: true },
  antelope: { ...deer, name: 'Antelope', colors: { coat: '#d9a55c' }, size: 0.77, travels: TOGETHER },
  whiteStag: { ...deer, name: 'White stag', colors: { coat: '#f3f0ea' }, size: 1.25, sizes: undefined, antlers: true },
  crane: { ...crane, name: 'Crane', size: 0.83, sizes: SIZES, walk: 1.4 },
  whiteCrane: { ...crane, name: 'White crane', colors: { coat: '#fbf8f0', tail: '#ece6da', legs: '#6b6470', bill: '#d9a441', crown: '#e0503c' }, size: 0.92, walk: 1.2 },
  heron: {
    name: 'Grey heron', body: 'heron', size: 0.85, sizes: SIZES, lowest: -0.45, walk: 0.5, run: 6, travels: { stays: SELDOM, far: [15, 50], gap: 4, shore: true },
    flies: { high: 14, shy: 34, below: 26, beats: 6, speed: 10 }, flights: { every: [100, 260], far: [50, 220], high: [9, 17], form: 'loose', gap: 4, to: 'bank' },
  },
  drake: { ...duck, name: 'Drake' },
  duck: { ...duck, name: 'Duck', colors: { coat: '#a98660', back: '#7f6146', breast: '#b8946a', head: '#94734f', collar: '#a98660', bill: '#c98a45', tail: '#cdb48c' } },
  /** size 1: 23 m long, and `top` counts from the bottom of its pool. */
  lanternMaw: { name: 'Lantern beast', body: 'lanternMaw', size: 1, glows: '#7dffb8', eyeLight: 11, shine: 1.5, swims: true, lowest: -0.9, walk: 0.7, run: 0.7, room: 8, top: 7.5 },
  stork: {
    name: 'Stork', body: 'stork', size: 0.85, sizes: SIZES, lowest: 0.3, walk: 0.9, run: 7, travels: { ...STROLL, far: [40, 120], gap: 3.4 },
    flies: { high: 18, shy: 28, below: 22, flock: true, beats: 6.5, speed: 11 }, flights: { every: [120, 300], far: [120, 420], high: [28, 48], form: 'loose', gap: 5, to: 'land', glides: 0.65 },
  },
  bay: { ...horse, name: 'Bay horse', marked: true, size: 1 },
  dun: { ...horse, name: 'Dun horse', colors: { coat: '#c9b18c', mane: '#4c3a30' }, size: 0.96 },
  grey: { ...horse, name: 'Grey horse', colors: { coat: '#b9b4b0', mane: '#ece8e2' }, size: 1.03 },
  foal: { ...horse, name: 'Foal', colors: { coat: '#a5683f', mane: '#3a2923' }, size: 0.62 },
  sheep: { ...sheep, name: 'Sheep', size: 1 },
  darkSheep: { ...sheep, name: 'Dark sheep', colors: { fleece: '#6b5648', face: '#2f2625' }, size: 1 },
  lamb: { ...sheep, name: 'Lamb', colors: { fleece: '#fbf6ea', face: '#57494a' }, size: 0.6 },
  hare: { ...hare, name: 'Hare' },
  boar: { ...boar, name: 'Wild boar', size: 1.05 },
  piglet: { ...boar, name: 'Piglet', colors: { coat: '#a5764c', legs: '#a5764c' }, size: 0.42, marked: true },
  grovewalker: { name: 'Grovewalker', body: 'tortoise', size: 1, lowest: 1.5, walk: 0.55, run: 0.55, room: 7, top: 6.4 },
  fox: { ...fox, name: 'Fox', size: 1 },
  foxCub: { ...fox, name: 'Fox cub', colors: { coat: '#d57c43' }, size: 0.55 },
  bear: { ...bear, name: 'Bear', size: 1 },
  bearCub: { ...bear, name: 'Bear cub', colors: { coat: '#7d5840' }, size: 0.45 },
  polarBear: { ...bear, name: 'Polar bear', colors: { coat: '#f1ead9', muzzle: '#dccfb8', feet: '#d3c7b2' }, size: 1.3 },
  polarCub: { ...bear, name: 'Polar bear cub', colors: { coat: '#f6f1e4', muzzle: '#e2d7c2', feet: '#d9cebb' }, size: 0.55 },
  arcticFox: { ...fox, name: 'Arctic fox', colors: { coat: '#f3f1ec', belly: '#ffffff', legs: '#dcd8d2', ears: '#c9c5c2' }, coats: [[4, {}], [1, { coat: '#7d8794', belly: '#a3abb4', legs: '#59616d', ears: '#4b525d' }]], size: 0.95 },
  whiteHare: { ...hare, name: 'White hare', colors: { coat: '#f0eee9', belly: '#ffffff', tail: '#ffffff' } },
  livingTree: { name: 'Living tree', body: 'tree', size: 1, lowest: 1.5, walk: 0.9, run: 0.9, room: 4.5, top: 20 },
  antlered: { name: 'Old antlered one', body: 'antlered', size: 3.1, glows: '#7df0c8', shine: 0.3, lowest: 1.5, walk: 1.5, run: 1.5, room: 3, top: 11 },
  mooseBull: { ...moose, name: 'Moose bull', size: 1, antlers: true },
  mooseCow: { ...moose, name: 'Moose cow', colors: { coat: '#6d5040' }, size: 0.95 },
  mooseCalf: { ...moose, name: 'Moose calf', colors: { coat: '#9a6844', dark: '#6b4a35' }, size: 0.55, marked: true },
  wolf: { ...wolf, name: 'Wolf', size: 1 },
  darkWolf: { ...wolf, name: 'Dark wolf', colors: { coat: '#55515a', back: '#35333b', belly: '#8f8a90' }, size: 1 },
  capercaillie: { name: 'Capercaillie', body: 'grouse', size: 1, sizes: SIZES, lowest: 0.7, walk: 0.7, run: 12, flies: { high: 17, shy: 42, below: 34 }, travels: STROLL },
  mossback: { name: 'Mossback', body: 'mossback', size: 3.4, lowest: 1.5, walk: 1.3, run: 1.3, room: 6, top: 13.5 },
  northernWolf: { name: 'Northern wolf', body: 'northernWolf', size: 4.6, glows: '#6fe6c0', shine: 0.4, lowest: 1.5, walk: 1.9, run: 1.9, room: 6, top: 9.5 },
  duncoat: { ...pony, name: 'Dun pony', colors: { coat: '#b79a72', mane: '#4c3c33', light: '#80664f' }, size: 0.96 },
  chestnut: { ...pony, name: 'Chestnut pony', size: 1 },
  darkPony: { ...pony, name: 'Dark pony', colors: { coat: '#54463f', mane: '#2b2527', light: '#6e5d52' }, size: 1 },
  ponyFoal: { ...pony, name: 'Pony foal', colors: { coat: '#93614a', mane: '#e2cba0', light: '#f1e2c2' }, size: 0.6 },
  redCow: { ...cattle, name: 'Long-haired cow', size: 1 },
  darkCow: { ...cattle, name: 'Dark long-haired cow', colors: { coat: '#8d4a28', dark: '#6b361f', light: '#a96337' }, size: 0.96 },
  cowCalf: { ...cattle, name: 'Long-haired calf', colors: { coat: '#cf8a4e', dark: '#b06d38', light: '#e2a566' }, size: 0.6, marked: true },
  blackcock: { ...grouse, name: 'Black grouse' },
  greyhen: { ...grouse, name: 'Black grouse hen', colors: { coat: '#8e6748', breast: '#b08a62', wings: '#77543a' }, marked: true },
  squirrel: { name: 'Ground squirrel', body: 'squirrel', size: 1, sizes: SIZES, lowest: 0.9, walk: 1.1, run: 7, digs: { shy: 38, below: 30 }, outings: BURROW },
  pooka: { name: 'Pooka', body: 'pooka', size: 1, glows: '#ffb530', eyeLight: 0.42, lowest: 0.7, walk: 1.5, run: 13 },
  bustard: { name: 'Great bustard', body: 'bustard', size: 1, sizes: SIZES, lowest: 0.7, walk: 0.8, run: 13, flies: { high: 14, shy: 48, below: 36 }, travels: STROLL },
  viper: { name: 'Steppe viper', body: 'viper', size: 1, lowest: 0.7, walk: 0.7, run: 2.6, travels: { stays: OFTEN, far: [10, 35], pace: 1.3, gap: 3, still: true } },
  windHorse: { ...horse, name: 'Wind horse', body: 'windHorse', size: 1.25, sizes: undefined, run: 13 },
  centaur: { ...centaur, name: 'Centaurs', rider: { holds: 'spear', beard: true, short: true }, marked: true },
  centaurArcher: { ...centaur, name: 'Centaur archer', colors: { coat: '#c9b18c', hair: '#6b4028', skin: '#d6a07a', cloth: '#a3503d' }, rider: { holds: 'bow' } },
  centaurElder: { ...centaur, name: 'Old centaur', colors: { coat: '#b9b4b0', hair: '#ece8e2', skin: '#b97f5c', cloth: '#c79a4a' }, rider: { beard: true }, size: 1.04 },
  centaurGuard: { ...centaur, name: 'Centaur guard', colors: { coat: '#54463f', skin: '#b97f5c', cloth: '#7d6a4a' }, rider: { holds: 'spear', beard: true, short: true } },
  centaurYoung: { ...centaur, name: 'Young centaur', colors: { coat: '#a5683f', hair: '#6b4028', skin: '#d6a07a', cloth: '#a3503d' }, size: 0.62 },
  // Kept in the villages (villagers.ts). Hens and geese only flutter out of the way.
  cow: { ...cattle, name: 'Cow', colors: { coat: '#a8683c', dark: '#96592f', light: '#b87a4a' }, size: 0.86 },
  goat: { ...ibex, name: 'Goat', colors: { coat: '#efe9dc', belly: '#fbf7ee', dark: '#8d8073', horns: '#8a7a64', ridges: '#6f5c48' }, size: 0.68 },
  pig: { ...boar, name: 'Pig', colors: { coat: '#e2a48f', stripes: '#e2a48f', tail: '#d0907b', ears: '#d0907b', snout: '#eebaa8', hooves: '#7a5548' }, size: 0.82, marked: true, walk: 0.7 },
  workHorse: { ...pony, name: 'Work horse', colors: { coat: '#6d5344', mane: '#e8dcc2', light: '#f1e8d6' }, size: 1.05 },
  dog: { ...wolf, name: 'Dog', colors: { coat: '#6d4a34', back: '#4c3226', belly: '#f0e4cc', eyes: '#2a1a14' }, size: 0.6 },
  whiteGoose: { name: 'White goose', body: 'goose', colors: { coat: '#f6f3ea', dark: '#e2ddd0', belly: '#fffdf6' }, size: 0.8, sizes: SIZES, lowest: 0.15, walk: 0.6, run: 3, flies: { high: 0.5, shy: 16, below: 14 } },
  hen: { ...hen, name: 'Hen', colors: { ...HEN, coat: '#a8623a', breast: '#c07f4c', wings: '#8c4d2c', white: '#c07f4c', tail: '#5e3524' } },
  whiteHen: { ...hen, name: 'White hen', colors: { ...HEN, coat: '#f3efe4', breast: '#fdfaf2', wings: '#e2dccd', white: '#fdfaf2', tail: '#d6cfbd' } },
  cock: { ...hen, name: 'Cock', body: 'blackGrouse', colors: { ...HEN, coat: '#b5562a', breast: '#7a3420', wings: '#d08a3c', white: '#2f5a4c', comb: '#e23a2c' }, size: 0.8 },
  serpent: { name: 'Earth serpent', body: 'serpent', size: 1, lowest: 1.5, walk: 1.1, run: 1.1, long: 55, room: 3.5, top: 7 },
  muskOx: { ...muskOx, name: 'Musk ox', size: 1 },
  muskCalf: { ...muskOx, name: 'Musk ox calf', colors: { coat: '#64483a', dark: '#483429' }, size: 0.55, marked: true },
  whiteWolf: { ...wolf, name: 'White wolf', colors: { coat: '#e4e3df', back: '#c3c6ca', belly: '#f7f5f0' }, size: 1 },
  snowGrouse: { ...grouse, name: 'Snow grouse', body: 'snowGrouse' },
  mammoth: { ...mammoth, name: 'Mammoths', size: 1, antlers: true, room: 2.4, top: 5.5 },
  mammothCow: { ...mammoth, name: 'Mammoth cow', size: 0.82, room: 2, top: 4.6 },
  mammothRed: { ...mammoth, name: 'Red mammoth cow', colors: { coat: '#82532f', light: '#a56f45' }, size: 0.84, room: 2, top: 4.6 },
  mammothCalf: { ...mammoth, name: 'Mammoth calf', colors: { coat: '#935f3a', dark: '#6f4429', light: '#b07a4d' }, size: 0.42, marked: true, room: 1, top: 2.3 },
  chamois: { ...chamois, name: 'Chamois', size: 1 },
  chamoisKid: { ...chamois, name: 'Chamois kid', colors: { coat: '#c4935f' }, size: 0.6, marked: true },
  ibexBuck: { ...ibex, name: 'Ibex buck', size: 1, antlers: true },
  ibexDoe: { ...ibex, name: 'Ibex doe', colors: DOE, size: 0.82 },
  ibexKid: { ...ibex, name: 'Ibex kid', colors: DOE, size: 0.48, marked: true },
  marmot: { name: 'Marmot', body: 'marmot', size: 1, sizes: SIZES, lowest: 0.9, walk: 0.8, run: 6, digs: { shy: 40, below: 32 }, outings: BURROW },
  griffin: { name: 'Griffin', body: 'griffin', size: 1, lowest: 1.5, walk: 0, run: 14, room: 3.2, top: 5, soars: { round: 34, high: 7 } },
  oldCatfish: { name: 'Old catfish', body: 'giantFish', size: 26, swims: true, deep: 2.6, lowest: -6.5, walk: 1.3, run: 1.3, room: 14, top: -2 },
  giantKoi: { name: 'Giant koi', body: 'giantFish', size: 24, swims: true, deep: 2.6, lowest: -6.5, walk: 1.5, run: 1.5, room: 14, top: -2 },
  longNeck: { name: 'Long neck of the lake', body: 'longNeck', size: 1, swims: true, lowest: -7, walk: 1.5, run: 1.5, room: 9, top: 10 },
  swan: { ...swan, ...SWAN_FLIES, name: 'Swan' },
  cob: { ...swan, ...SWAN_FLIES, name: 'Swan with raised wings', marked: true },
  cygnet: { ...swan, name: 'Young swan', colors: { coat: '#b3aba3', shade: '#978f88', bill: '#6d6467' }, size: 0.45 },
  goose: { ...goose, name: 'Grey goose' },
  pelican: { name: 'Pelican', body: 'pelican', size: 1, sizes: SIZES, swims: true, lowest: -0.35, walk: 0.7, run: 12, flies: { high: 20, shy: 48, below: 36, flock: true, beats: 7 }, travels: { ...AFLOAT, gap: 3 }, flights: { every: [110, 280], far: [180, 560], high: [26, 42], form: 'line', gap: 4.6 } },
  otter: { ...otter, name: 'Otter' },
  otterAfloat: { ...otter, name: 'Otter on its back', swims: true, lowest: -0.6, walk: 0.35 },
  beaver: { name: 'Beaver', body: 'beaver', size: 1.1, sizes: SIZES, swims: true, lowest: -0.55, walk: 0.8, run: 0.8, dives: { shy: 30, below: 26 }, outings: { every: [15, 45], stays: [3, 14], far: 16, swims: 1.3, dives: [1, 3] } },
  seal: { ...seal, name: 'Seal', size: 1 },
  sealPup: { ...seal, outings: undefined, name: 'Seal pup', colors: { coat: '#f6f3ec', dark: '#e2ddd4', belly: '#ffffff' }, marked: true, size: 0.5 },
  moonHare: { name: 'Moon hare', body: 'hare', colors: { coat: '#6f7fa3' }, size: 5, glows: '#4fc3e8', lowest: 1.5, walk: 3.2, run: 3.2, room: 2, top: 4.5 },
};

/** The part of the day in which something is met, in hours. May pass midnight. */
export type Hours = readonly [from: number, to: number];
export const within = ([from, to]: Hours, hour: number) => (from < to ? hour >= from && hour < to : hour >= from || hour < to);

/** Chance that birds that mostly go in company are met alone. */
export const ALONE = 0.12;

export interface HerdKind {
  name: string;
  /** Chance compared with the other herds of the same land. */
  share: number;
  /** Species, and the least and most of them. */
  of: readonly (readonly [id: string, least: number, most: number])[];
  hours?: Hours;
  /** Only in these patches of the biome, by number: zones by height in the Mountains. */
  patches?: readonly number[];
  /** Only where the land is at least and less than so warm, 0 to 1: `warm` of Land.at. The Snowfield lies below about 0.24, the steppe above 0.6. */
  warm?: readonly [from: number, to: number];
  /** Chance that only one of them comes, of any of the species. */
  alone?: number;
}

const herd = (name: string, share: number, of: HerdKind['of'], hours?: Hours, patches?: readonly number[], warm?: HerdKind['warm']): HerdKind => ({ name, share, of, hours, patches, warm });
const DEER = herd('Deer', 30, [['buck', 1, 1], ['doe', 1, 3], ['fawn', 0, 2]]);

/** Land as cold as beside the Snowfield, for reindeer; cool enough for animals of the high mountains; and all but warm land, for moose. */
const COLD = [0, 0.25] as const, COOL = [0, 0.45] as const, MILD = [0, 0.6] as const;

/** Which herds live in which land. Biomes and small biomes refer to these. */
export const HERDS = {
  meadow: [
    DEER,
    herd('Sheep', 26, [['sheep', 4, 8], ['darkSheep', 0, 1], ['lamb', 0, 3]]),
    herd('Hares', 24, [['hare', 2, 5]]),
    herd('Storks', 18, [['stork', 1, 2]], [5, 20.5]),
    { ...herd('Cranes', 9, [['crane', 2, 4]]), alone: ALONE },
    herd('Wild horses', 9, [['bay', 1, 3], ['dun', 1, 2], ['grey', 0, 2], ['foal', 0, 1]]),
    herd('Wild boar', 9, [['boar', 1, 3], ['piglet', 0, 5]]),
    herd('Foxes', 9, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('White stag', 4, [['whiteStag', 1, 1]], [4.5, 8.5]),
  ],
  wild: [
    DEER,
    herd('Wild boar', 24, [['boar', 1, 3], ['piglet', 0, 5]]),
    herd('Foxes', 20, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Bears', 6, [['bear', 1, 1], ['bearCub', 0, 2]]),
    herd('Hares', 7, [['hare', 2, 4]]),
    herd('Wolves', 8, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5]),
    herd('White stag', 3, [['whiteStag', 1, 1]], [4.5, 8.5]),
  ],
  pine: [
    herd('Deer', 26, DEER.of),
    herd('Moose', 13, [['mooseBull', 1, 1]]),
    herd('Moose with calves', 13, [['mooseCow', 1, 1], ['mooseCalf', 1, 2]]),
    herd('Wolves', 26, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5]),
    herd('Capercaillies', 24, [['capercaillie', 2, 5]], [4.5, 20]),
    herd('Foxes', 14, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Bears', 8, [['bear', 1, 1], ['bearCub', 0, 2]]),
    herd('Black grouse', 10, [['blackcock', 2, 3], ['greyhen', 2, 5]], [4.5, 20]),
    herd('Reindeer', 22, [['reindeer', 3, 6]], undefined, undefined, COLD),
  ],
  heath: [
    herd('Large deer herd', 22, [['buck', 1, 2], ['doe', 3, 6], ['fawn', 1, 3]]),
    herd('Shaggy ponies', 19, [['chestnut', 1, 2], ['darkPony', 1, 2], ['duncoat', 0, 2], ['ponyFoal', 0, 2]]),
    herd('Long-haired cattle', 17, [['redCow', 2, 4], ['darkCow', 0, 2], ['cowCalf', 0, 2]]),
    herd('Black grouse', 22, [['blackcock', 2, 3], ['greyhen', 2, 5]], [4.5, 20]),
    herd('Ground squirrels', 15, [['squirrel', 4, 7]], [6, 19.5]),
    herd('Hares', 13, [['hare', 2, 4]]),
    herd('Foxes', 7, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Pooka among ponies', 1.2, [['chestnut', 1, 1], ['darkPony', 1, 2], ['duncoat', 1, 1], ['pooka', 1, 1]], [21, 4.5]),
  ],
  dell: [DEER, herd('Hares', 20, [['hare', 2, 4]]), herd('Foxes', 12, [['fox', 1, 2], ['foxCub', 0, 3]])],
  bog: [herd('Moose', 40, [['mooseBull', 1, 1]]), herd('Moose with calves', 35, [['mooseCow', 1, 1], ['mooseCalf', 1, 2]]), { ...herd('Cranes', 35, [['crane', 2, 4]]), alone: ALONE }],
  pool: [DEER, herd('Wild boar', 18, [['boar', 1, 3], ['piglet', 0, 5]]), herd('Foxes', 12, [['fox', 1, 2], ['foxCub', 0, 3]])],
  steppe: [
    herd('Antelopes', 30, [['antelope', 5, 10]]),
    herd('Steppe horses', 21, [['dun', 2, 4], ['bay', 2, 3], ['grey', 0, 2], ['foal', 0, 2]]),
    herd('Great bustards', 20, [['bustard', 3, 7]], [4.5, 20.5]),
    herd('Vipers', 11, [['viper', 1, 2]], [7, 20]),
    herd('Foxes', 9, [['fox', 1, 2], ['foxCub', 0, 3]]),
    herd('Wolves', 13, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5]),
    herd('Ground squirrels', 12, [['squirrel', 4, 7]], [6, 19.5]),
    herd('Hares', 9, [['hare', 2, 4]]),
    herd('Wind horse among horses', 2.5, [['windHorse', 1, 1], ['dun', 2, 3], ['bay', 1, 2], ['grey', 0, 1]], [4, 8]),
  ],
  salt: [herd('Cranes', 60, [['crane', 6, 12]]), herd('Steppe horses', 25, [['dun', 2, 4], ['bay', 2, 3], ['grey', 0, 2], ['foal', 0, 2]]), herd('Antelopes', 25, [['antelope', 4, 8]])],
  snow: [
    herd('Reindeer', 32, [['reindeer', 3, 7]]),
    herd('White hares', 15, [['whiteHare', 2, 4]]),
    herd('Arctic foxes', 15, [['arcticFox', 1, 3]]),
    herd('Polar bears', 10, [['polarBear', 1, 1], ['polarCub', 0, 2]]),
    herd('Musk oxen', 16, [['muskOx', 3, 5], ['muskCalf', 0, 2]]),
    herd('Snow grouse', 14, [['snowGrouse', 4, 9]], [5, 20.5]),
    herd('White wolves', 18, [['whiteWolf', 2, 4]], [18.5, 6.5]),
  ],
  ice: [herd('Reindeer', 40, [['reindeer', 3, 5]]), herd('Arctic foxes', 30, [['arcticFox', 1, 2]]), herd('Polar bears', 30, [['polarBear', 1, 1], ['polarCub', 0, 2]])],
  hotSpring: [herd('Reindeer', 60, [['reindeer', 3, 6]]), herd('White hares', 40, [['whiteHare', 2, 5]])],
  /** Zones: 0 bare rock, 1 broken stone, 2 high meadows, 3 the wooded foot. */
  mountain: [
    herd('Chamois', 30, [['chamois', 3, 6], ['chamoisKid', 0, 3]], undefined, [1, 2, 3]),
    herd('Ibex', 26, [['ibexBuck', 1, 3], ['ibexDoe', 2, 4], ['ibexKid', 0, 2]], undefined, [0, 1, 2]),
    herd('Marmots', 26, [['marmot', 3, 6]], [6, 19.5], [1, 2]),
    herd('Deer', 26, DEER.of, undefined, [3]),
    herd('Bears', 7, [['bear', 1, 1], ['bearCub', 0, 2]], undefined, [2, 3]),
    herd('Hares', 9, [['hare', 2, 4]], undefined, [2, 3]),
    herd('Foxes', 7, [['fox', 1, 2], ['foxCub', 0, 3]], undefined, [3]),
    herd('Wolves', 7, [['wolf', 2, 4], ['darkWolf', 0, 1]], [18.5, 6.5], [3]),
    herd('Capercaillies', 11, [['capercaillie', 2, 5]], [4.5, 20], [3]),
    herd('Black grouse', 10, [['blackcock', 2, 3], ['greyhen', 2, 5]], [4.5, 20], [2]),
    herd('Snow grouse', 14, [['snowGrouse', 4, 9]], [5, 20.5], [0, 1], COOL),
    herd('White hares', 9, [['whiteHare', 2, 4]], undefined, [0, 1], COOL),
    herd('Reindeer', 20, [['reindeer', 3, 6]], undefined, [1, 2, 3], COLD),
  ],
  marsh: [
    herd('Flock of cranes', 32, [['crane', 6, 13]]),
    { ...herd('Ducks', 32, [['drake', 2, 4], ['duck', 3, 7]]), alone: ALONE },
    herd('Grey heron', 22, [['heron', 1, 3]]),
    herd('Storks', 14, [['stork', 1, 2]], [5, 20.5]),
    herd('Moose', 9, [['mooseBull', 1, 1]], undefined, undefined, MILD),
    herd('Moose with calves', 7, [['mooseCow', 1, 1], ['mooseCalf', 1, 2]], undefined, undefined, MILD),
    herd('Wild boar', 11, [['boar', 1, 3], ['piglet', 0, 5]]),
    herd('White crane among cranes', 2.5, [['whiteCrane', 1, 1], ['crane', 2, 5]], [4, 8]),
  ],
} satisfies Record<string, readonly HerdKind[]>;

export interface GiantKind {
  id: string;
  /** The biome it lives in, large or small. */
  home: string;
  /** Places tried in each map cell, where its home is small. */
  tries?: number;
  hours: Hours;
  /** Only under an open sky. */
  clear: boolean;
  /** Rests until the balloon is this close, metres. */
  wakes: number;
  /** Share of the map cells that hold one, if not that of CFG.animals.giants: the legendary ones are rarer still. */
  share?: number;
  /** Not a giant but a herd of these, which lives like other herds but shows from as far as a giant. */
  herd?: readonly string[];
  /** How far apart that herd stands, compared with centaurs. */
  spread?: number;
  /** Lives on a level ledge high up, with a drop beside it. */
  ledge?: boolean;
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
  { id: 'mammoth', home: 'Snowfield', hours: [6, 20], clear: false, wakes: 0, share: 0.35, herd: ['mammoth', 'mammothCalf', 'mammothRed', 'mammothCow'], spread: 3 },
  { id: 'griffin', home: 'Mountains', hours: [6, 19.5], clear: false, wakes: 150, share: 0.35, ledge: true },
  { id: 'lanternMaw', home: 'Marsh', hours: [20.5, 4.5], clear: false, wakes: 130, share: 1, tries: 150 },
  { id: 'oldCatfish', home: 'Lake', hours: [5, 20.5], clear: false, wakes: 420, share: 0.7, tries: 60 },
  { id: 'giantKoi', home: 'Lake', hours: [20.5, 5], clear: true, wakes: 420, share: 0.7, tries: 60 },
  { id: 'longNeck', home: 'Lake', hours: [5, 20.5], clear: false, wakes: 230, share: 0.35, tries: 60 },
];
