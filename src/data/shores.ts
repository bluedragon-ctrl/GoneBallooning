import { ALONE, type HerdKind } from './animals';

/*
 * Animals of lakes, rivers and streams, besides the fish (fish.ts). Their species are in animals.ts. Where they live is worked
 * out in src/sim/shores.ts; they move like all herds, src/sim/animals.ts. Beaver lodges and the fishing eagle are drawn by
 * src/render/shoreView.ts.
 */

/** Waters by the names of Land.nameAt. */
export type ShoreWater = 'Lake' | 'River' | 'Stream' | 'Pond' | 'Mountain lake' | 'Salt lake';

/** `share` counts only against the others that live at the same water. */
export interface ShoreKind extends HerdKind {
  waters: Partial<Record<ShoreWater, number>>;
  /** How much more or less often in some large biomes. */
  lands?: Readonly<Record<string, number>>;
  /** The same for all biomes that `lands` does not name. Without it 1. */
  elsewhere?: number;
  /** The same at lakes in green land with Dry steppe close by, see SHORE.steppe. Without it they count as any other. */
  bySteppe?: number;
}

/** One map cell of this size holds at most one herd: with this chance, if one of so many places tried is at a shore. */
export const SHORE = {
  cell: 150, share: 0.75, tries: 7,
  /** Share of its shores that stay empty all the same: the Snowfield is meant to be a lonely land. */
  empty: { Snowfield: 0.5 } as Readonly<Record<string, number>>,
  /** Farthest way from the water to its bank, metres, and the depth that swimmers need. */
  bank: 36, deep: 0.9,
  /** How close the Dry steppe has to be to a lake for its birds to come there, metres. */
  steppe: 1000,
  /** Waters too shallow for that, where less will do. */
  shallow: { 'Salt lake': 0.5 } as Partial<Record<ShoreWater, number>>,
};

const COLD = { Snowfield: 0, Mountains: 0.3 };

export const SHORE_HERDS: readonly ShoreKind[] = [
  { name: 'Swans', share: 26, of: [['swan', 1, 1], ['cob', 1, 1], ['cygnet', 0, 4]], waters: { Lake: 1, Pond: 0.6, River: 0.35 }, lands: { ...COLD, 'Dry steppe': 0.4 } },
  // without young they all fly, and go about together
  { name: 'Swans', share: 12, of: [['swan', 4, 8]], waters: { Lake: 1, River: 0.35 }, lands: { ...COLD, 'Dry steppe': 0.4 }, alone: ALONE },
  { name: 'Grey geese', share: 28, of: [['goose', 8, 16]], waters: { Lake: 1, River: 1, Pond: 0.3 }, lands: { Mountains: 0.3, Snowfield: 0.5 }, alone: ALONE },
  { name: 'Ducks', share: 32, of: [['drake', 2, 4], ['duck', 3, 7]], waters: { Lake: 0.8, River: 1, Pond: 1.2, Stream: 0.7, 'Mountain lake': 1 }, lands: { Snowfield: 0.3 }, alone: ALONE },
  { name: 'Otters', share: 24, of: [['otter', 2, 3], ['otterAfloat', 0, 1]], waters: { River: 1, Stream: 1.2, Lake: 0.5 }, lands: { 'Dry steppe': 0.3, Snowfield: 0.5 }, hours: [4.5, 22] },
  { name: 'Grey heron', share: 16, of: [['heron', 1, 2]], waters: { Lake: 1, River: 1, Pond: 1.2, Stream: 0.6 }, lands: { ...COLD, 'Dry steppe': 0 } },
  { name: 'Pelicans', share: 60, of: [['pelican', 7, 14]], waters: { Lake: 1, 'Salt lake': 1.4, River: 0.3 }, lands: { 'Dry steppe': 1 }, elsewhere: 0, bySteppe: 1, alone: ALONE },
  { name: 'Seals', share: 60, of: [['seal', 3, 5], ['sealPup', 0, 2]], waters: { Lake: 1, River: 0.7 }, lands: { Snowfield: 1 }, elsewhere: 0 },
];

/** Lodges of beavers in wooded land, and who comes out of them in the evening. y = metres its foot lies below the water. */
export const LODGES = {
  cell: 600, share: 0.75, tries: 30, waters: ['Stream', 'River', 'Pond', 'Lake'] as readonly string[], lands: { 'Pine forest': 1, 'Wild wood': 1, Meadow: 0.4, Mountains: 0.4 } as Readonly<Record<string, number>>,
  /** Half its width and its height, which keep the balloon out. */
  room: 3.2, top: 2.1, far: 700,
  beavers: { name: 'Beavers', share: 1, of: [['beaver', 2, 4]], hours: [18, 7.5] } satisfies HerdKind as HerdKind,
};

/** Fishing eagles, by day. One round: it circles, stoops at `stoop`, strikes the water at `strike` and is back on its circle at `back`, seconds. */
export const FISHERS = {
  cell: 1400, share: 0.8, tries: 40, notIn: ['Snowfield', 'Dry steppe'] as readonly string[], far: 900, most: 2, size: 1.3,
  round: 44, high: 28, speed: 10,
  every: 74, stoop: 40, strike: 46.7, back: 58,
  /** Chance of a catch, and when it has eaten it. */
  luck: 0.7, eats: [62, 72] as const,
};
