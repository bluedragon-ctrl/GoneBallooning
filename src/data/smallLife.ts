import type { PlantKind } from './plants';
import type { Hours } from './animals';

/**
 * All settings of the small life in one place: birds, butterflies and lights. Nearly all are only drawn. How many there are,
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
 * included. name and all = one and many, for those that are not animals of animals.ts as well.
 */
export const AIR_BIRDS = {
  goose: { long: 2.6, high: 1.3 }, crane: { long: 3.6, high: 1.7 },
  buzzard: { long: 5, high: 2.5, name: 'Common buzzard', all: 'Common buzzards' }, goldenEagle: { long: 5.2, high: 2.6, name: 'Golden eagle', all: 'Golden eagles' },
} as const;
export type AirBirdId = keyof typeof AIR_BIRDS;

/** Flocks at all heights, each flying the way the wind blows there. air = their own speed, m/s. birds = the least and most in one. cranes = share of the flocks, the others are geese. gap = metres from one bird to the next, back and to the side. beats = of the wings, radians per second. */
export const FLOCKS = { flocks: 7, birds: [7, 16], far: 480, air: 6, size: 1.25, cranes: 0.45, gap: { goose: [3.2, 2.8], crane: [3.8, 3.6] }, beats: { goose: 9, crane: 5 } } as const;

/** Common buzzards and golden eagles that circle where the air rises. */
export const SOARERS = {
  groups: 4, birds: 3, far: 1000, size: 1.3,
  /** Lift, m/s, that is worth circling in, and lift too weak to stay. */
  good: 0.7, weak: 0.35,
  /** Share of the groups that are golden eagles, by large biome. Elsewhere none are. */
  eagles: { 'Dry steppe': 1, 'Mountains': 1, 'Meadow': 0.12, 'Wild wood': 0.12 } as Readonly<Record<string, number>>,
};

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
