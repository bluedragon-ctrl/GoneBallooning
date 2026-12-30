import { GIANTS, SPECIES } from './animals';
import type { BodyKind } from './coats';
import { SCHOOLS } from './fish';
import { HERD_NAMES, RARE_ANIMALS } from './landing';
import { LANDMARKS, landmarkKind, type LandmarkId, type Rarity } from './landmarks';
import { PLANETS, SIGHTS } from './nightSky';
import { AIR_BIRDS } from './smallLife';

/**
 * What the game recognises in a photo, and how it rates it with 1 to 3 stars (decided by the user). What is in the
 * picture is worked out in src/sim/recognise.ts; the stars show in the album and on the print.
 */
export const RATING = {
  /**
   * How much of the picture an animal or landmark fills, as a share of its height or width, whichever is more, for 1, 2 and
   * 3 stars. Zoom counts. Below the first it is too small to be recognised. It does not matter which way an animal stands.
   */
  fills: [0.05, 0.11, 0.25],
  /** Less than this share of it in the picture and in full view, by the edge or by what stands before it, costs a star. */
  whole: 0.7,
  /** Less than this share is not recognised, unless what shows still fills so much of the picture. */
  least: 0.3,
  fillsStill: 0.15,
  /** Landmarks and giants get the third star only this close, metres, because they fill the picture from very far away. */
  close: 300,
  /** Haze thicker than this, 0 to 1, hides everything. */
  haze: 0.75,
  /** A special moment gives a star more: high in the air, metres; just gone under water, seconds; running at this share of its speed; young this close to a grown one, metres. */
  moment: { up: 0.5, dived: 1.5, runs: 0.4, young: 10 },
  /** Which of several gives the photo its name: stars count most, then how close it is to the middle, whether it is rare, and whether it is an animal. Sights of the sky weigh as much as so many stars: more than something small and far off, less than a good picture of an animal. */
  striking: { middle: 1, rare: 0.6, animal: 0.3, sky: { moon: 1.1, aurora: 1.4, sight: 1.5, planet: 1.5, comet: 1.6, shooting: 1.9 } },
  /** A photo remembers this many at most. */
  most: 8,
  /** Sights of the night sky: how clearly stars or the moon must show, 0 to 1; how strong the northern lights and a comet must be; how close the camera must show a planet, and other sights as a share of their best zoom; how much of a constellation must be in the picture, as a share of its width. */
  sky: { clear: 0.35, aurora: 0.12, comet: 0.25, planet: 3.5, sight: 0.5, figure: 0.75 },
} as const;

/** Length and height of each kind of model at size 1, metres. Giants in the water and those that wind along show less of themselves. tests/recognise.test.ts compares them with the models. */
export const BODIES: Readonly<Record<BodyKind | 'fish', readonly [long: number, high: number]>> = {
  fish: [1, 0.3], // of the schools, times their length
  deer: [2.9, 2.8], crane: [2.2, 2.7], stork: [2.3, 2.5], heron: [2.3, 2.5], horse: [3.6, 3.2], sheep: [2, 1.5], hare: [0.95, 1.3], boar: [2.7, 1.6], fox: [3.1, 1.7],
  bear: [4.1, 2.4], moose: [4.1, 3.3], wolf: [3.1, 2.1], grouse: [2.2, 1.3], blackGrouse: [1.7, 1], squirrel: [1.3, 0.45], pony: [3.4, 2.4], cattle: [3.9, 2.4],
  muskOx: [3.9, 2.2], mammoth: [8, 5.5], snowGrouse: [1.7, 1], bustard: [2.1, 2], viper: [1.45, 0.7], chamois: [2.4, 2.5], ibex: [2.8, 2.6], marmot: [2, 0.7],
  centaur: [2.9, 3.9], duck: [1.5, 0.8], swan: [2.5, 1.9], goose: [2, 0.95], pelican: [2.7, 1.45], otter: [2.3, 0.7], beaver: [2.3, 0.7], seal: [2.9, 1.2],
  tortoise: [17.8, 12], tree: [13.8, 21.8], antlered: [2.9, 4.2], mossback: [4.1, 4.1], northernWolf: [3.1, 2.1], pooka: [5.3, 3.2], windHorse: [5.3, 3.4], griffin: [8.3, 5.3],
  lanternMaw: [16, 7.5], longNeck: [18, 10], giantFish: [1.2, 0.35], serpent: [38, 4],
};

/** While they rest they look like a hill, a tree or stones in the water. The photo does not give them away. */
export const DISGUISED: readonly BodyKind[] = ['tortoise', 'tree', 'longNeck'];
export const YOUNG: readonly string[] = ['fawn', 'foal', 'lamb', 'piglet', 'foxCub', 'bearCub', 'polarCub', 'mooseCalf', 'ponyFoal', 'cowCalf', 'muskCalf', 'mammothCalf', 'chamoisKid', 'ibexKid', 'cygnet', 'sealPup', 'centaurYoung'];

const SKY = { moon: 'Moon', comet: 'Comet', shooting: 'Shooting star', aurora: 'Northern lights' };
export type SkyId = keyof typeof SKY | keyof typeof PLANETS | keyof typeof SIGHTS;

/** Something in a photo. It is kept with the photo, so ids must not change their meaning. */
export interface Subject {
  kind: 'animal' | 'landmark' | 'sky';
  /** Of the species, the kind of landmark, or the sight of the sky. */
  id: string;
  /** 1 to 3. Sights of the sky have none, because zoom alone would always give them all (decided by the user). */
  stars?: number;
  /** Landmarks: which one of its world. */
  place?: string;
}

/** Birds of the air that are not among the species. */
const inAir = (id: string) => (AIR_BIRDS as Record<string, { name?: string; all?: string }>)[id];

/** Those named after a whole herd or like their own kind. */
const ONE: Readonly<Record<string, string>> = { centaur: 'Centaur', mammoth: 'Mammoth' };

/** Fish of the schools by their look, which is also their id in photos. */
export const FISH_NAMES: Readonly<Record<string, string>> = Object.fromEntries(SCHOOLS.map((k) => [k.fish, k.fish[0].toUpperCase() + k.fish.slice(1)]));

/** Told like landmarks without being one: villages, and what is no longer in the game but in photos taken earlier. */
export const VILLAGE_ID = 'village';
const OTHERS: Readonly<Record<string, { name: string; rarity: Rarity }>> = { [VILLAGE_ID]: { name: 'Village', rarity: 'rare' }, viaduct: { name: 'Viaduct', rarity: 'rare' }, treehouses: { name: 'Treehouse village', rarity: 'rare' } };

/** The name of one of it, or null if this version of the game does not know it. */
export function subjectName({ kind, id }: Pick<Subject, 'kind' | 'id'>): string | null {
  if (kind === 'animal') return ONE[id] ?? SPECIES[id]?.name ?? inAir(id)?.name ?? FISH_NAMES[id] ?? null;
  if (kind === 'landmark') return (landmarkKind(id as LandmarkId) ?? OTHERS[id])?.name ?? null;
  return (SKY as Record<string, string>)[id] ?? (PLANETS as Record<string, { name: string }>)[id]?.name ?? (SIGHTS as Record<string, { name: string }>)[id]?.name ?? null;
}

/** Animals of one herd belong together: buck, doe and fawn. One family is one discovery in the journal. */
export const familyOf = ({ kind, id }: Pick<Subject, 'kind' | 'id'>): string =>
  kind !== 'animal' ? `${kind} ${id}` : HERD_NAMES.get(id) ?? GIANTS.find((g) => g.herd?.includes(id))?.id ?? id;

/** Sights of the sky that are not to be seen on most nights, or not in every world. */
const RARE_SKY: Readonly<Record<string, Rarity>> = { comet: 'rare', aurora: 'rare', broken: 'rare', hole: 'legendary' };

/** How rare something is to meet. Photos and journal say so, unless it is common (decided by the user). */
export function rarityOf({ kind, id }: Pick<Subject, 'kind' | 'id'>): Rarity {
  if (kind === 'landmark') return (landmarkKind(id as LandmarkId) ?? OTHERS[id])?.rarity ?? 'common';
  if (kind === 'sky') return RARE_SKY[id] ?? 'common';
  const air = (AIR_BIRDS as Record<string, { rarity?: Rarity }>)[id]?.rarity;
  if (air) return air;
  return GIANTS.some((g) => g.id === id || g.herd?.includes(id)) ? 'legendary' : RARE_ANIMALS.includes(id) ? 'rare' : 'common';
}

/** What the journal calls a discovery: animals by their herd, like the landing screen. */
export const discoveryName = (s: Pick<Subject, 'kind' | 'id'>): string | null => (s.kind === 'animal' && SPECIES[s.id] ? HERD_NAMES.get(s.id) ?? SPECIES[familyOf(s)]?.name ?? null : (s.kind === 'animal' && inAir(s.id)?.all) || subjectName(s));

const count = (kind: Subject['kind'], ids: readonly string[]) => new Set(ids.map((id) => familyOf({ kind, id }))).size;
/** How many discoveries there are of each kind. */
export const DISCOVERIES: Readonly<Record<Subject['kind'], number>> = {
  animal: count('animal', [...Object.keys(SPECIES), ...Object.keys(AIR_BIRDS), ...Object.keys(FISH_NAMES)]),
  landmark: count('landmark', [...Object.keys(LANDMARKS), VILLAGE_ID]),
  sky: count('sky', [SKY, PLANETS, SIGHTS].flatMap((all) => Object.keys(all))),
};
