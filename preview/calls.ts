import type { CallId } from '../src/data/calls';
import type { Rng } from '../src/sim/random';
import { CALL_SOUNDS, near, times } from '../src/sound/callSounds';
import type { Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[]; /** Louder than the others, as it would be in the game. */ loud?: number }

/** Brassy, bursting up from a low start and held at full strength. high = the held note, Hz; chest = loudness of the rumble below it. */
function mammothTrumpet(r: Rng, high: number, long: number, harsh: number, chest: number): Voice[] {
  const p = near(r, high), l = near(r, long, 0.12), hold = near(r, 0.68, 0.1);
  return [
    { long: l, pitch: times([[0, 0.55], [0.1, 0.94], [0.25, 1], [hold, 1.05], [1, 0.6]], p), soft: 5000, rough: 0.03 * harsh, hoarse: [[0, 0.4], [0.2, 0.18 * harsh], [0.7, 0.22 * harsh], [1, 0.5]], breath: [[0, 0.2], [0.15, 0.07], [1, 0.2]], shake: [near(r, 27), 0.02, 0.3 * harsh],
      loud: [[0, 0], [0.07, 0.85], [0.25, 1], [0.85, 0.95], [1, 0]], throat: [[[[0, 1.2 * p], [0.25, 2.1 * p], [1, 1.3 * p]], 260, 1], [[[0, 700], [0.3, 1050], [1, 750]], 340, 1], [1900, 550, 0.6], [3200, 900, 0.25]] },
    { at: 0.05, long: l, peak: chest, pitch: near(r, 58), soft: 900, rough: 0.04, breath: 0.08, throat: [[150, 80, 0.8], [330, 130, 1], [700, 200, 0.4]] },
  ];
}

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  { id: 'mammoth-2a', name: 'Mammoth, trumpet A', about: 'Second try: deeper and louder', loud: 1.35, sing: (r) => mammothTrumpet(r, 215, 2, 1, 0.3) },
  { id: 'mammoth-2b', name: 'Mammoth, trumpet B', about: 'Second try: deepest, with a strong rumble below', loud: 1.35, sing: (r) => mammothTrumpet(r, 155, 2.4, 1.2, 0.6) },
  { id: 'calf-2a', name: 'Mammoth calf A', about: 'Second try: deeper', sing: (r) => mammothTrumpet(r, 470, 0.75, 0.5, 0.08) },
  { id: 'calf-2b', name: 'Mammoth calf B', about: 'Second try: deeper still', sing: (r) => mammothTrumpet(r, 340, 0.9, 0.6, 0.12) },
];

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
  griffin: 'Griffin',
  northernWolf: 'Northern wolf',
  longNeck: 'Long neck',
  lanternBeast: 'Lantern beast',
  grovewalker: 'Grovewalker',
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
