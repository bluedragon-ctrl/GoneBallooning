import type { CallId } from '../src/data/calls';
import { mix } from '../src/sim/math';
import type { Rng } from '../src/sim/random';
import { CALL_SOUNDS } from '../src/sound/callSounds';
import type { Curve, Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[]; /** Louder than the others, as it would be in the game. */ loud?: number }

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  { id: 'bellSmall', name: 'Bell, small and bright', about: 'Strikes three o\'clock. Fits a small village.', sing: (r) => hours(r, 640, 0.8, 1.5) },
  { id: 'bellMiddle', name: 'Bell, middle', about: 'Strikes three o\'clock, a little slower.', sing: (r) => hours(r, 430, 1, 1.8) },
  { id: 'bellDeep', name: 'Bell, large and deep', about: 'Strikes three o\'clock, with the longest ring.', sing: (r) => hours(r, 290, 1.25, 2.1) },
  { id: 'bellEvening', name: 'Evening ringing', about: 'The middle bell swings: strokes come in pairs, swell and fade away.', sing: (r) => swinging(r, 430) },
  { id: 'bellPair', name: 'Two bells', about: 'A small and a middle bell in turn, for a festive ringing.', sing: pair },
];

/** Partials of a church bell: times its pitch, loudness, seconds until it has faded to a third. The third above the pitch is a minor one, which makes a bell sound like a bell. */
const PARTIALS: readonly (readonly [by: number, loud: number, fades: number])[] = [
  [0.5, 0.4, 1.7], [1, 0.55, 1.05], [1.003, 0.25, 1.05], [1.19, 0.5, 0.9], [1.195, 0.2, 0.9], [1.5, 0.18, 0.5], [2, 0.8, 0.55], [2.51, 0.22, 0.28], [3.01, 0.35, 0.24], [4.17, 0.2, 0.13], [5.43, 0.12, 0.08],
];
const FADES: Curve = Array.from({ length: 13 }, (_, i) => [i / 12, i < 12 ? Math.exp((-4 * i) / 12) : 0] as const);

/** One stroke. lasts = how long it rings next to others, hard = how bright the stroke is. */
function stroke(r: Rng, at: number, pitch: number, lasts: number, peak = 1, hard = 1): Voice[] {
  const voices: Voice[] = [
    ...PARTIALS.map(([by, loud, fades]): Voice => ({ at, still: true, tones: [1], pitch: pitch * by, peak: peak * loud * (by > 2 ? hard : 1), long: Math.min(4.2, 4 * fades * lasts), loud: FADES })),
    { at, long: 0.06, peak: 0.16 * peak * hard, pitch: 200, breath: 0.95, soft: 6000, loud: [[0, 1], [0.3, 0.4], [1, 0]], throat: [[pitch * 4, pitch, 1], [pitch * 7, 2 * pitch, 0.6]] },
  ];
  return voices.map((v) => ({ ...v, peak: v.peak! * mix(0.95, 1.05, r()) }));
}

/** Each village has a bell of its own pitch. */
const cast = (r: Rng, pitch: number) => pitch * mix(0.93, 1.07, r());

function hours(r: Rng, pitch: number, lasts: number, every: number): Voice[] {
  const p = cast(r, pitch);
  return [0, 1, 2].flatMap((i) => stroke(r, i * every, p, lasts));
}

function swinging(r: Rng, pitch: number): Voice[] {
  const p = cast(r, pitch), loud = [0.35, 0.6, 0.85, 1, 0.95, 0.75, 0.5, 0.28];
  return loud.flatMap((l, i) => stroke(r, i * 0.62 + (i % 2 ? 0.07 : 0), p, 0.8, l, mix(0.5, 1, l)));
}

function pair(r: Rng): Voice[] {
  const p = cast(r, 430), high = p * 1.335;
  return Array.from({ length: 8 }, (_, i) => stroke(r, i * 0.58 + 0.03 * r(), i % 2 ? p : high, 0.75, i % 2 ? 1 : 0.8)).flat();
}

const NAMES: Readonly<Record<CallId, string>> = {
  sheep: 'Sheep',
  lamb: 'Lamb',
  cow: 'Cow',
  whinny: 'Horse, whinny',
  snort: 'Horse, snort',
  wolf: 'Wolf, alone',
  pack: 'Wolf pack',
  eagleOwl: 'Owl, deep',
  tawnyOwl: 'Owl, classic',
  raven: 'Raven',
  duck: 'Duck',
  goose: 'Goose',
  crane: 'Crane',
  skylark: 'Skylark',
  stag: 'Stag, roar',
  bark: 'Deer, bark',
  mooseCow: 'Moose cow',
  boar: 'Wild boar',
  piglet: 'Piglets',
  marmot: 'Marmot',
  grouse: 'Black grouse, bubbling',
  hiss: 'Black grouse, hiss',
  jay: 'Jay',
  fishingEagle: 'Fishing eagle',
  goldenEagle: 'Golden eagle',
  swan: 'Swan',
  seal: 'Seal',
  stork: 'Stork, bill',
  mooseBull: 'Moose bull, deep',
  mooseBullNasal: 'Moose bull, nasal',
  wings: 'Grouse, wings',
  heavyWings: 'Capercaillie, wings',
  mammothRumble: 'Mammoth, rumble',
  mammothTrumpet: 'Mammoth, trumpet',
  mammothTrumpetDeep: 'Mammoth, deepest trumpet',
  mammothCalf: 'Mammoth calf',
  mammothCalfDeep: 'Mammoth calf, deeper',
  griffin: 'Griffin',
  northernWolf: 'Northern wolf',
  longNeck: 'Long neck',
  lanternBeast: 'Lantern beast',
  grovewalker: 'Grovewalker',
  henCluck: 'Hen, clucking',
  henCackle: 'Hen, cackling',
  cockBright: 'Cock, bright',
  cockHoarse: 'Cock, deeper and hoarse',
  dogLarge: 'Dog, large',
  dogSmall: 'Dog, smaller',
  goatSoft: 'Goat, soft',
  goatNasal: 'Goat, nasal',
  pigCalm: 'Pig, calm',
  pigSqueal: 'Pig, with a squeal',
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
