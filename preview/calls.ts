import type { CallId } from '../src/data/calls';
import type { Rng } from '../src/sim/random';
import { CALL_SOUNDS } from '../src/sound/callSounds';
import type { Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[]; /** Louder than the others, as it would be in the game. */ loud?: number }

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [];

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
