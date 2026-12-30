import type { PlantKind } from './plants';
import type { Hours } from './animals';

/**
 * All settings of the small life in one place: birds, butterflies and lights. Butterflies and lights are only drawn. How many there are,
 * where they live and when they are out. Herds, giants and everything else that can be met is in animals.ts.
 *
 * Drawn by src/render/: airBirdView.ts (flocks and birds that circle), starlings.ts, birdView.ts (storks and skylarks), woodBirds.ts (jays,
 * owls and ravens), butterflyView.ts, wisps.ts, marshView.ts (fireflies and giant water lilies). The models of all birds are in src/render/animals/birds.ts, their colours in coats.ts.
 * Animals of the day and of the night come and go with the daylight, see DAYLIGHT in light.ts and src/sim/daylight.ts.
 * Landmarks name their own guests in landmarks.ts: `nest` (storks), `ravens` and `butterflies`.
 *
 * far = metres from the balloon up to which they show. size = times the model; most are larger than life, or they would not show.
 */

/** Wetness of the weather at which the animals of the day begin to hide, and at which none is out. */
export const HIDE_FROM_RAIN = [0.1, 0.4] as const;

/**
 * Birds that show the wind and rising air. Unlike the others here they are part of the simulation (src/sim/airBirds.ts), so the
 * glass can follow them and photos recognise them. long and high = what counts as their size in a photo at size 1, metres, wings
 * included. name and all = one and many, for those that are not animals of animals.ts as well. The fishing eagle and the
 * small birds after it are here for photos; where they are is in src/sim/shores.ts and src/sim/smallBirds.ts. The starling's size
 * is that of one bird; a photo rates the whole cloud.
 */
export const AIR_BIRDS = {
  goose: { long: 2.6, high: 1.3 }, crane: { long: 3.6, high: 1.7 },
  buzzard: { long: 5, high: 2.5, name: 'Common buzzard', all: 'Common buzzards' }, goldenEagle: { long: 5.2, high: 2.6, name: 'Golden eagle', all: 'Golden eagles' },
  albatross: { long: 7.5, high: 2.8, name: 'Wandering albatross', all: 'Wandering albatrosses', rarity: 'rare' }, beardedVulture: { long: 6.5, high: 2.8, name: 'Bearded vulture', all: 'Bearded vultures' },
  fishingEagle: { long: 5.2, high: 2.6, name: 'Fishing eagle', all: 'Fishing eagles' },
  skylark: { long: 1.5, high: 0.75, name: 'Skylark', all: 'Skylarks' }, jay: { long: 1.6, high: 0.8, name: 'Jay', all: 'Jays' },
  raven: { long: 2.4, high: 1.2, name: 'Raven', all: 'Ravens' }, owl: { long: 1.8, high: 1.2, name: 'Owl', all: 'Owls' },
  starling: { long: 2, high: 0.8, name: 'Starling', all: 'Starlings' },
  redKite: { long: 4.5, high: 2.3, name: 'Red kite', all: 'Red kites' }, snowPetrel: { long: 3.4, high: 1.7, name: 'Snow petrel', all: 'Snow petrels' },
} as const;
/** Those that are flocks, soar or wander. */
export type AirBirdId = Exclude<keyof typeof AIR_BIRDS, 'fishingEagle' | 'skylark' | 'jay' | 'raven' | 'owl' | 'starling'>;

/** Flocks at all heights, each flying the way the wind blows there. air = their own speed, m/s. birds = the least and most in one, sizes between them the most common. alone = share that are a single bird. cranes = share of the flocks, the others are geese. gap = metres from one bird to the next, back and to the side. beats = of the wings, radians per second. */
export const FLOCKS = { flocks: 4, birds: [3, 24], alone: 0.12, far: 480, air: 6, size: 1.25, cranes: 0.25, gap: { goose: [3.2, 2.8], crane: [3.8, 3.6] }, beats: { goose: 9, crane: 5 } } as const;

/**
 * The shape of flocks of geese and cranes, here and on their flights from water to water (src/sim/formation.ts). line = share of
 * the flocks that are one slanting line, hook = share with only a short second arm; the others are a V. longer and hooked =
 * share of the followers on the longer arm, least and most, in a V and in a hook. uneven = how far a bird may be from an even
 * place, in places. sway = metres each moves forth and back and to the side as it flies, rate = radians per second.
 */
export const FORMATION = { line: 0.2, hook: 0.25, longer: [0.5, 0.65], hooked: [0.72, 0.85], uneven: 0.4, sway: 0.45, rate: 0.5 } as const;

/** Common buzzards and golden eagles that circle where the air rises. */
export const SOARERS = {
  groups: 4, far: 1000, size: 1.3,
  /** Chances of one, two, three or four circling together. */
  birds: { buzzard: [8, 7, 3, 2], goldenEagle: [7, 3] },
  /** Each circles in its own way: least and most radius, m, and speed, m/s. stack = m from one up to the next, uneven = m more or less. */
  radius: [15, 34], speed: [8, 10], stack: 6, uneven: 1,
  /** Lift, m/s, that is worth circling in, and lift too weak to stay. */
  good: 0.7, weak: 0.35,
  /** Share of the groups that are golden eagles, by large biome. Elsewhere none are. */
  eagles: { 'Dry steppe': 1, 'Mountains': 1, 'Meadow': 0.12, 'Wild wood': 0.12 } as Readonly<Record<string, number>>,
};

/**
 * Birds that wander alone on still wings and never land, one of each kind at most. homes = share of the looks that find one in
 * a large biome; water = it wants large water instead. chance = that one comes when a place suits it, rest = seconds until
 * it is looked for again after that was turned down or one has left, stays = seconds until it flies away. speed in m/s,
 * high = metres above ground or water, roams = metres from the middle of its ground. swing = how far it turns to each side,
 * radians, and every = seconds from one side and back. contour: it follows the slopes.
 */
export interface Wanderer {
  homes?: Readonly<Record<string, number>>;
  water?: boolean;
  chance: number;
  rest: number;
  stays: readonly [number, number];
  speed: number;
  high: readonly [number, number];
  roams: number;
  swing: number;
  every: number;
  contour?: boolean;
}
export const WANDERERS: Readonly<Record<'albatross' | 'beardedVulture' | 'redKite' | 'snowPetrel', Wanderer>> = {
  albatross: { water: true, chance: 0.3, rest: 600, stays: [150, 320], speed: 14, high: [10, 35], roams: 170, swing: 1.2, every: 11 },
  beardedVulture: { homes: { 'Mountains': 1 }, chance: 0.5, rest: 240, stays: [180, 360], speed: 10, high: [18, 35], roams: 240, swing: 0.35, every: 23, contour: true },
  redKite: { homes: { 'Meadow': 1, 'Heath': 0.5, 'Wild wood': 0.35 }, chance: 0.8, rest: 90, stays: [180, 420], speed: 8, high: [25, 70], roams: 160, swing: 0.9, every: 15 },
  snowPetrel: { homes: { 'Snowfield': 1 }, chance: 0.7, rest: 150, stays: [150, 300], speed: 11, high: [12, 45], roams: 130, swing: 1.1, every: 6 },
};
/** far = metres up to which they are kept. size = times their models, as those that circle. */
export const WANDERING = { far: 900, size: 1.3 };

/** One cloud of starlings as they gather before they sleep. few = with less movement in the system settings. high = metres above the ground, drift = part of the wind that carries them. */
export const STARLINGS = { birds: 1500, few: 500, far: 750, home: 'Heath', hours: [17, 20.2] as Hours, high: 52, drift: 0.6 };

/** Storks at the nearest nests. */
export const STORKS = { nests: 3, far: 800, size: 0.85 };

/** Skylarks over the nearest flower fields, so many over each. */
export const SKYLARKS = {
  fields: 4, birds: 2, far: 380, size: 1.15,
  /** One song flight, seconds: how often, and when it has climbed, sinks and has landed. The rest it sits hidden in the grass. */
  every: 75, up: 16, down: 60, landed: 66,
  /** Metres above the ground. */
  high: [28, 60] as const,
};

/** Birds that sit on treetops. parties = groups at once, shy = how close the balloon may come, stay = seconds until they move on, arc = height of their flight. */
export interface TreeBirds { parties: number; birds: readonly [number, number]; speed: number; shy: number; stay: readonly [number, number]; arc: number; feet: number; flaps: number; size: number; glides: boolean }
export const JAYS: TreeBirds = { parties: 3, birds: [3, 5], speed: 13, shy: 50, stay: [40, 100], arc: 9, feet: 0.4, flaps: 17, size: 1.25, glides: false };
export const OWLS: TreeBirds = { parties: 2, birds: [1, 1], speed: 9, shy: 26, stay: [14, 34], arc: 2.5, feet: 0, flaps: 3.2, size: 1.15, glides: true };
/** The trees jays and owls live on, up to far from the balloon. Beyond gone they are forgotten. */
export const TREETOPS = { trees: ['beech', 'copper', 'lime'] as readonly PlantKind[], far: 170, gone: 250 };

/** A pair at each landmark that has them. */
export const RAVENS = { far: 700, size: 1.3 };

/** most = in the cloud over one landmark, spread = metres around it. */
export const BUTTERFLIES = { most: 120, far: 420, spread: 19, size: 0.75, colors: ['#f08a3c', '#f6d352', '#6fa8ec', '#fbf7ee', '#e26a9a'] };

/**
 * Fireflies over the Marshes on clear nights, in swarms: one in each square of `cell` metres, so many in each. They blink:
 * lit = share of the time each one shines, blink = seconds from one light to the next. high = metres above ground or water,
 * drift = part of the wind they give way to. dark = clouds at which they begin to go out, and at which none is left.
 */
export const FIREFLIES = { cell: 27, each: 6, far: 210, high: [0.7, 3.4] as const, roams: 11, lit: 0.42, blink: [3.2, 6] as const, drift: 0.5, dark: [0.3, 0.55] as const };

/** Rare giant water lilies in the pools of the Marshes. share = part of the squares of `cell` metres that may hold one, room = metres of open water around it, deep = least depth. Places are found by src/sim/lilies.ts. */
export const GIANT_LILIES = { cell: 480, share: 0.6, tries: 40, size: [0.9, 1.25] as const, room: 6.5, deep: 1, far: 750 };

/** Pale lights over pools on clear nights. reach = metres from the middle of the pool, drift = part of the wind they go with. dark = clouds at which they begin to go out, and at which none is left. */
export const WISPS = { home: 'Birch dell', places: 4, each: 8, far: 900, reach: 16, drift: 0.3, dark: [0.2, 0.4] as const };
