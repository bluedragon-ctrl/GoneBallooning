import type { FishLook } from './fishLooks';

/**
 * All settings of the fish in one place: which there are, where they live, how they swim and jump. Their shapes and colours
 * are in fishLooks.ts. The giant ones, the old catfish and the giant koi, are species in animals.ts.
 *
 * Where each school lives, and where it swims to, is worked out in src/sim/fish.ts from the seed; src/render/fishView.ts draws them, moving with
 * the time of the world. They are only something to see: nothing touches them.
 */

/** Kinds of water. high = mountain lakes. */
export type Water = 'lake' | 'river' | 'stream' | 'pond' | 'high';

export interface SchoolKind {
  name: string;
  fish: FishLook;
  /** How often it is met in each kind of water, compared with the others there. */
  share: Readonly<Partial<Record<Water, number>>>;
  /** Times as often in cold land. */
  cold?: number;
  /** How many swim together. */
  many: readonly [least: number, most: number];
  /** Metres. Larger than life, or they could not be seen from the balloon. */
  long: number;
  /** Half the length and half the width of the school, metres. */
  spread: readonly [along: number, across: number];
  /** Least water under it, and how far below the surface its fish swim, metres. */
  deep: number;
  under: readonly [least: number, most: number];
  /** m/s. */
  speed: number;
  /** As for the herds: seconds a school stays around one place, and metres it then swims to the next. */
  travels: { stays: readonly [least: number, most: number]; far: readonly [least: number, most: number] };
  /** Brightness of the backs seen from above. Silver fish have dark backs, and flash where they turn on their side. */
  back: number;
  silver?: boolean;
  jumps?: boolean;
}

export const SCHOOLS: readonly SchoolKind[] = [
  { name: 'Shoal of roach', fish: 'roach', share: { lake: 30, river: 22, pond: 30 }, many: [150, 260], long: 1.15, spread: [8.5, 2.7], deep: 1.8, under: [0.5, 1.7], speed: 0.8, travels: { stays: [60, 240], far: [40, 100] }, back: 0.38, silver: true, jumps: true },
  { name: 'Shoal of bleak', fish: 'bleak', share: { lake: 28, river: 20, pond: 14 }, many: [160, 280], long: 0.9, spread: [7.5, 2.2], deep: 1.5, under: [0.45, 1.2], speed: 1, travels: { stays: [40, 180], far: [40, 100] }, back: 0.36, silver: true, jumps: true },
  { name: 'Perch', fish: 'perch', share: { lake: 14, river: 9, pond: 16 }, many: [14, 34], long: 1.3, spread: [6, 2.4], deep: 1.6, under: [0.6, 1.6], speed: 0.6, travels: { stays: [120, 360], far: [30, 80] }, back: 0.6 },
  { name: 'Carp', fish: 'carp', share: { lake: 12, river: 6, pond: 26 }, cold: 0.3, many: [2, 6], long: 2.2, spread: [3.6, 2], deep: 1.7, under: [0.7, 1.3], speed: 0.45, travels: { stays: [200, 500], far: [25, 60] }, back: 0.75, jumps: true },
  { name: 'Pike', fish: 'pike', share: { lake: 9, river: 7, pond: 10 }, many: [1, 2], long: 3, spread: [4, 2.4], deep: 1.8, under: [0.7, 1.2], speed: 0.5, travels: { stays: [300, 700], far: [20, 50] }, back: 0.6 },
  { name: 'Trout', fish: 'trout', share: { lake: 4, river: 14, stream: 60, high: 60 }, cold: 2.5, many: [5, 14], long: 1.4, spread: [4, 0.9], deep: 1, under: [0.45, 0.9], speed: 0.8, travels: { stays: [90, 300], far: [30, 90] }, back: 0.7, jumps: true },
  { name: 'Salmon', fish: 'salmon', share: { lake: 2, river: 13 }, cold: 4, many: [18, 42], long: 2, spread: [9, 2.4], deep: 1.8, under: [0.55, 1.4], speed: 1.1, travels: { stays: [20, 90], far: [90, 150] }, back: 1, jumps: true },
  { name: 'Catfish', fish: 'catfish', share: { lake: 6, river: 7 }, cold: 0.4, many: [1, 1], long: 4.2, spread: [0, 0], deep: 2.8, under: [0.9, 1.2], speed: 0.45, travels: { stays: [300, 800], far: [30, 70] }, back: 0.6 },
  { name: 'Sturgeon', fish: 'sturgeon', share: { lake: 5, river: 8 }, many: [1, 3], long: 5, spread: [6, 2.4], deep: 2.8, under: [0.9, 1.4], speed: 0.6, travels: { stays: [90, 300], far: [70, 140] }, back: 0.6 },
];

export const FISH = {
  /** At most one school in each square of this many metres, and the share of squares with water that hold one. */
  cell: 90, share: 0.8, tries: 6,
  /** Landmarks in or beside the water always have a school this close to their edge, metres. */
  landmark: 45,
  /** Large biomes that count as cold land. */
  cold: ['Pine forest', 'Snowfield', 'Mountains'] as readonly string[],
  /**
   * Between its stays a school swims to another place, at most `stops` places in a row and then back the same way. None is
   * farther than `roam` from its home; `step` = metres between the points of the way there. Schools of landmarks stay.
   */
  travel: { stops: 3, roam: 160, step: 6 },
  /** While it stays, a school swims round and round a long loop: half its length, tried from the longest, and its width compared with that. */
  loops: [34, 22, 13, 7] as const, slim: [0.42, 0.16] as const,
  /** How far away they are drawn, metres: small fish, and those longer than 1.8 m. */
  far: [170, 280] as const,
  /** They give way to a low balloon: within so many metres of it, by this much, from this height on down to where they do so most. */
  shy: { within: 13, by: 5, below: [16, 5] as const },
} as const;

/**
 * Jumps, and rings where a fish takes a fly. Each school has its chances again and again: every = seconds between two of them.
 * jump, ring = share of them that are taken by day; busy = times as often in the hours when fish feed. high = of a jump, in lengths
 * of the fish. ring: seconds it lasts, and metres it grows to.
 */
export const LEAPS = { every: 8, lanes: 2, jump: 0.035, ring: 0.3, busy: 3, hours: [[4.5, 8.5], [17.5, 21.5]] as const, high: 0.8, last: 4.5, wide: 3.2 };
