import type { CallId } from '../src/data/calls';
import { mix } from '../src/sim/math';
import type { Rng } from '../src/sim/random';
import { bleat, boarGrunts, CALL_SOUNDS, near, times } from '../src/sound/callSounds';
import type { Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[]; /** Louder than the others, as it would be in the game. */ loud?: number }

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  { id: 'henCluck', name: 'Hen, clucking', about: 'Quiet clucks while she looks for food.', sing: (r) => clucks(r) },
  { id: 'henCackle', name: 'Hen, cackling', about: 'Clucks that end in one loud cackle, now and then.', sing: cackle },
  { id: 'cockBright', name: 'Cock, bright', about: 'Crows, mostly in the early morning.', sing: (r) => crow(r, 760, 0.12) },
  { id: 'cockHoarse', name: 'Cock, deeper and hoarse', about: 'The same crow from a large old cock.', sing: (r) => crow(r, 560, 0.35) },
  { id: 'dogLarge', name: 'Dog, large', about: 'Two to four deep barks.', sing: (r) => woofs(r, 260, 1) },
  { id: 'dogSmall', name: 'Dog, smaller', about: 'The same barks, higher and quicker.', sing: (r) => woofs(r, 430, 1.35) },
  { id: 'goatSoft', name: 'Goat, soft', about: 'The approved bleat of the sheep, higher and shorter.', sing: (r) => [bleat(r, 250, 0.75, 1.12)] },
  { id: 'goatNasal', name: 'Goat, nasal', about: 'Its own voice: it trembles faster and harder than a sheep.', sing: (r) => [nasalBleat(r)] },
  { id: 'pigCalm', name: 'Pig, calm', about: 'The approved grunts of the wild boar, higher and lighter.', sing: (r) => boarGrunts(r, 105, 1.2) },
  { id: 'pigSqueal', name: 'Pig, with a squeal', about: 'The same grunts and a short squeal at the end.', sing: gruntsAndSqueal },
];

function clucks(r: Rng, count = 4 + Math.floor(4 * r()), by = 1): Voice[] {
  const p = near(r, 1) * by, out: Voice[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    const long = near(r, 0.085, 0.2);
    out.push({
      at, long, peak: near(r, 0.7, 0.25), pitch: times([[0, 330], [0.25, 470], [1, 290]], near(r, p, 0.06)), soft: 3200, rough: 0.03, hoarse: 0.2, breath: 0.08,
      loud: [[0, 0], [0.15, 1], [0.5, 0.6], [1, 0]], throat: [[950, 240, 1], [1900, 350, 0.55], [3300, 600, 0.2]],
    });
    at += long + near(r, 0.24, 0.45);
  }
  return out;
}

function cackle(r: Rng): Voice[] {
  const start = clucks(r, 3 + Math.floor(3 * r()), 1.08), last = start[start.length - 1], at = last.at! + last.long + 0.09;
  return [...start, {
    at, long: near(r, 0.5, 0.15), pitch: times([[0, 420], [0.18, 780], [0.45, 860], [0.8, 700], [1, 480]], near(r, 1)), soft: 5000, rough: 0.035, hoarse: [[0, 0.3], [0.3, 0.12], [1, 0.4]], breath: 0.1,
    loud: [[0, 0], [0.12, 0.8], [0.4, 1], [0.75, 0.7], [1, 0]], throat: [[[[0, 900], [0.3, 1450], [1, 1050]], 280, 1], [2500, 420, 0.7], [3800, 650, 0.3]],
  }];
}

/** Four notes: short, shorter, a high one, and a long one that sinks. high = the highest note, Hz. */
function crow(r: Rng, high: number, hoarse: number): Voice[] {
  const p = near(r, high, 0.06), slow = near(r, 1, 0.1), out: Voice[] = [];
  const notes: [long: number, gap: number, peak: number, pitch: readonly (readonly [number, number])[]][] = [
    [0.2, 0.05, 0.65, [[0, 0.5], [0.4, 0.72], [1, 0.62]]],
    [0.13, 0.03, 0.7, [[0, 0.66], [0.5, 0.8], [1, 0.72]]],
    [0.36, 0.03, 1, [[0, 0.74], [0.35, 1], [0.8, 0.97], [1, 0.82]]],
    [near(r, 1.05, 0.15), 0, 0.95, [[0, 0.78], [0.12, 0.94], [0.45, 0.88], [0.75, 0.7], [1, 0.46]]],
  ];
  let at = 0;
  for (const [long, gap, peak, pitch] of notes) {
    out.push({
      at, long: long * slow, peak, pitch: times(pitch, p), soft: 5200, rough: 0.018 + 0.03 * hoarse, hoarse: [[0, 1.5 * hoarse], [0.25, hoarse], [0.7, hoarse], [1, Math.min(0.8, 2.2 * hoarse)]], breath: [[0, 0.06], [0.7, 0.05], [1, 0.2]],
      loud: [[0, 0], [0.12, 0.9], [0.5, 1], [0.8, 0.75], [1, 0]], throat: [[[[0, 1.4 * p], [0.4, 1.8 * p], [1, 1.35 * p]], 320, 1], [3.1 * p, 450, 0.7], [4.6 * p, 700, 0.3]],
    });
    at += (long + gap) * slow;
  }
  return out;
}

function woofs(r: Rng, pitch: number, size: number): Voice[] {
  const p = near(r, pitch), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(3 * r()); i < n; i++) {
    const long = near(r, 0.19 / size ** 0.5, 0.12);
    out.push({
      at, long, peak: near(r, 0.9, 0.1), pitch: times([[0, 0.7], [0.25, 1.15], [0.5, 1], [1, 0.55]], near(r, p, 0.05)), soft: 2400 * size, rough: 0.045, hoarse: 0.3, breath: 0.14,
      loud: [[0, 0], [0.12, 1], [0.45, 0.75], [1, 0]], throat: [[times([[0, 430], [0.3, 820], [1, 460]], size), 190, 1], [1350 * size, 260, 0.7], [2500 * size, 420, 0.3]],
    });
    at += long + near(r, mix(0.2, 0.42, r()), 0.15);
  }
  return out;
}

const nasalBleat = (r: Rng): Voice => ({
  long: near(r, 0.85, 0.2), pitch: times([[0, 0.86], [0.2, 1.1], [0.65, 1.02], [1, 0.8]], near(r, 285)), soft: 3400, rough: 0.035, hoarse: 0.12, breath: 0.08, shake: [near(r, 12.5, 0.12), 0.06, 0.78],
  loud: [[0, 0], [0.08, 0.85], [0.35, 1], [0.8, 0.7], [1, 0]], throat: [[[[0, 520], [0.2, 900], [1, 780]], 130, 0.8], [1950, 200, 1], [2900, 300, 0.75], [4000, 450, 0.3]],
});

function gruntsAndSqueal(r: Rng): Voice[] {
  const grunts = boarGrunts(r, 105, 1.2), last = grunts[grunts.length - 1];
  return [...grunts, {
    at: last.at! + last.long + 0.12, long: near(r, 0.45, 0.2), peak: 0.7, pitch: times([[0, 420], [0.3, 820], [0.7, 760], [1, 430]], near(r, 1, 0.1)), soft: 4200, rough: 0.04, hoarse: [[0, 0.4], [0.35, 0.1], [1, 0.45]], breath: 0.1,
    loud: [[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]], throat: [[1050, 320, 1], [2200, 450, 0.7], [3500, 650, 0.3]],
  }];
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
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
