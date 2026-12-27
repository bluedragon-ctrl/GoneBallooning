import type { CallId } from '../src/data/calls';
import type { Rng } from '../src/sim/random';
import { mix } from '../src/sim/math';
import { CALL_SOUNDS, howl, near, times } from '../src/sound/callSounds';
import type { Curve, Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[] }

/** Brassy, bursting up from a low start. high = the held note, Hz. */
function mammothTrumpet(r: Rng, high: number, long: number, harsh: number): Voice[] {
  const p = near(r, high), l = near(r, long, 0.15), hold = near(r, 0.6, 0.12);
  return [
    { long: l, pitch: times([[0, 0.5], [0.14, 0.92], [0.3, 1], [hold, 1.06], [1, 0.58]], p), soft: 5500, rough: 0.03 * harsh, hoarse: [[0, 0.4], [0.2, 0.15 * harsh], [0.7, 0.2 * harsh], [1, 0.5]], breath: [[0, 0.2], [0.2, 0.06], [1, 0.2]], shake: [near(r, 31), 0.02, 0.35 * harsh],
      loud: [[0, 0], [0.1, 0.7], [0.4, 1], [0.8, 0.8], [1, 0]], throat: [[[[0, 0.9 * p], [0.3, 1.5 * p], [1, p]], 320, 1], [3 * p, 480, 0.8], [5 * p, 700, 0.45], [4200, 1100, 0.15]] },
    { at: 0.05, long: l, peak: 0.22, pitch: 0.21 * p, soft: 900, rough: 0.04, breath: 0.1, throat: [[190, 90, 1], [420, 160, 0.6]] },
  ];
}

/** Felt more than heard. The overtones carry it on small speakers. */
const rumble = (r: Rng, pitch: number, long: number, at = 0, peak = 1): Voice => ({
  at, long: near(r, long, 0.15), peak, pitch: times([[0, 0.85], [0.35, 1.1], [0.7, 1.04], [1, 0.8]], near(r, pitch)), soft: 900, rough: 0.02, breath: 0.05, shake: [near(r, 6), 0.01, 0.25],
  loud: [[0, 0], [0.25, 0.9], [0.6, 1], [1, 0]], throat: [[2.4 * pitch, 70, 0.5], [[[0, 260], [0.5, 340], [1, 250]], 110, 1.4], [720, 200, 0.8]],
});

/** An eagle's scream over a lion's chest. scream and growl = how loud each part is. */
function griffin(r: Rng, high: number, scream: number, growl: number): Voice[] {
  const p = near(r, high), long = near(r, 1.5, 0.12), sink: Curve = [[0, 1.3], [0.35, 1.1], [1, 0.75]];
  return [
    { long, peak: scream, pitch: times([[0, 0.7], [0.12, 1.08], [0.5, 1], [1, 0.6]], p), soft: 6500, rough: 0.035, hoarse: [[0, 0.1], [0.5, 0.2], [1, 0.5]], breath: [[0, 0.08], [1, 0.25]], loud: [[0, 0], [0.08, 1], [0.6, 0.75], [1, 0]], throat: [[1.1 * p, 350, 1], [2.2 * p, 600, 0.7], [3.6 * p, 900, 0.3]] },
    { at: 0.25, long: long + 0.6, peak: growl, pitch: times([[0, 0.8], [0.3, 1.1], [1, 0.65]], near(r, 82)), soft: 1700, rough: 0.07, hoarse: 0.3, breath: 0.18, shake: [near(r, 24), 0.03, 0.4], loud: [[0, 0], [0.3, 1], [0.6, 0.8], [1, 0]], throat: [[times(sink, 320), 120, 1], [times(sink, 720), 190, 0.7], [times(sink, 1400), 320, 0.35]] },
  ];
}

/** The approved howl, larger and slower, with its own echoes from the forest. deep = loudness of a second voice an octave below. */
function northernWolf(r: Rng, high: number, deep: number): Voice[] {
  const p = near(r, high, 0.04), long = near(r, 5.2, 0.1), out = howl(r, 0, p, long, 1);
  if (deep) out.push(...howl(r, 0.12, p / 2, long, deep));
  return [...out, ...howl(r, 1.3, p * 0.995, long, 0.16), ...howl(r, 2.7, p * 0.99, long, 0.07)];
}

/** Long glides under water, as whales sing. */
function lakeSong(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch), long = near(r, 3.8, 0.12), song = (at: number, by: number, peak: number): Voice => ({
    at, long, peak, tones: [1, 0.4, 0.22, 0.08, 0.03], rough: 0.003, breath: 0.012, pitch: times([[0, 0.7], [0.3, 1], [0.55, 1.5], [0.7, 1.42], [1, 0.62]], p * by), shake: [4.2, 0.012, 0.15], loud: [[0, 0], [0.2, 0.7], [0.55, 1], [0.8, 0.6], [1, 0]],
  });
  return [song(0, 1, 1), song(0.9, 0.995, 0.22), song(1.9, 0.99, 0.09)];
}

/** Two deep notes like a horn in the fog. */
function lakeHorn(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch), note = (at: number, by: number, long: number, peak: number): Voice => ({
    at, long, peak, pitch: times([[0, 0.88], [0.12, 1], [0.8, 0.98], [1, 0.8]], p * by), soft: 1000, rough: 0.008, breath: 0.03, shake: [5, 0.006, 0.12], loud: [[0, 0], [0.15, 0.9], [0.75, 1], [1, 0]],
    throat: [[2.05 * p, 70, 1], [[[0, 330], [0.4, 470], [1, 350]], 120, 0.8], [900, 200, 0.3]],
  });
  const first = near(r, 1.7, 0.12);
  return [note(0, 1, first, 0.85), note(first + 0.15, 0.8, near(r, 2.4, 0.12), 1)];
}

function bubbles(r: Rng, from: number, until: number, count: number, peak: number): Voice[] {
  return Array.from({ length: count }, () => {
    const p = mix(260, 900, r() ** 1.5);
    return { at: mix(from, until, r()), long: near(r, 0.07, 0.35), peak: peak * mix(0.4, 1, r()), tones: [1, 0.08], pitch: [[0, p], [1, 1.7 * p]] as Curve, loud: [[0, 0], [0.15, 1], [1, 0]] as Curve };
  });
}

/** A huge frog that rattles, and the marsh bubbles. */
function mawCroak(r: Rng): Voice[] {
  const long = near(r, 1.5, 0.15), croak = (at: number, by: number, peak: number): Voice => ({
    at, long: long * by, peak, pitch: times([[0, 0.8], [0.3, 1.05], [1, 0.75]], near(r, 78)), soft: 2000, rough: 0.05, hoarse: 0.3, breath: 0.07, shake: [near(r, 15), 0.03, 0.8], loud: [[0, 0], [0.15, 0.9], [0.6, 1], [1, 0]],
    throat: [[[[0, 230], [0.4, 380], [1, 240]], 90, 1], [820, 160, 0.6], [1700, 300, 0.25]],
  });
  return [croak(0, 1, 1), croak(long + 0.35, 0.6, 0.75), ...bubbles(r, long * 0.7, long * 1.6 + 1.2, 13, 0.4)];
}

/** Soft and glassy, to lure: a few slow tones that beat against each other, over bubbles. */
function mawLure(r: Rng): Voice[] {
  const p = near(r, 330, 0.05), out: Voice[] = [];
  [1, 1.2, 0.9].forEach((by, i) => [1, 1.013].forEach((off) => out.push({ at: i * 1.15, long: 2.1, peak: 0.55, tones: [1, 0.05, 0.16, 0.02, 0.05], pitch: times([[0, 0.97], [0.3, 1], [1, 0.96]], p * by * off), shake: [3, 0.004, 0.25], loud: [[0, 0], [0.3, 1], [1, 0]] })));
  return [...out, { long: 4.2, peak: 0.35, pitch: near(r, 62), soft: 700, rough: 0.03, breath: 0.05, shake: [7, 0.01, 0.6], throat: [[160, 60, 1], [360, 110, 0.6]] }, ...bubbles(r, 0.4, 4.2, 9, 0.25)];
}

/** Old wood that bends: slow cracks that run together. */
function creak(r: Rng, at: number, long: number, tone: number, peak: number): Voice {
  return { at, long, peak, pitch: times([[0, 0.5], [0.4, 1.3], [0.75, 1], [1, 0.45]], near(r, 34, 0.2)), soft: 6000, rough: 0.1, breath: 0.05, loud: [[0, 0], [0.2, 0.7], [0.6, 1], [1, 0]], throat: [[[[0, tone], [0.5, 1.2 * tone], [1, 0.95 * tone]], 70, 1], [2.3 * tone, 150, 0.6], [4.1 * tone, 350, 0.3]] };
}

function groveGroan(r: Rng): Voice[] {
  const long = near(r, 3.4, 0.12);
  return [
    { long, pitch: times([[0, 0.8], [0.4, 1.12], [0.7, 1], [1, 0.62]], near(r, 64)), soft: 1200, rough: 0.03, hoarse: 0.2, breath: 0.08, shake: [near(r, 4), 0.012, 0.15], loud: [[0, 0], [0.3, 0.9], [0.6, 1], [1, 0]], throat: [[[[0, 180], [0.5, 290], [1, 190]], 80, 1], [[[0, 480], [0.5, 640], [1, 500]], 130, 0.6], [1300, 260, 0.2]] },
    creak(r, 0.3 * long, near(r, 0.9, 0.2), near(r, 420, 0.15), 0.4), creak(r, 0.8 * long, near(r, 1.3, 0.2), near(r, 330, 0.15), 0.35),
  ];
}

function groveBreath(r: Rng): Voice[] {
  const inLong = near(r, 1.4, 0.1), air = (at: number, long: number, from: number, to: number, peak: number): Voice => ({ at, long, peak, pitch: 60, soft: 500, breath: 0.95, loud: [[0, 0], [0.35, 1], [1, 0]], throat: [[[[0, from], [1, to]], 260, 1], [[[0, 2.6 * from], [1, 2.6 * to]], 600, 0.4]] });
  return [air(0, inLong, 320, 620, 0.35), air(inLong + 0.2, 2.8, 560, 230, 0.8), rumble(r, 58, 2.6, inLong + 0.2, 0.75), creak(r, 0.2, 1.1, near(r, 380, 0.15), 0.3)];
}

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  { id: 'mammoth-a', name: 'Mammoth, trumpet A', about: 'Bright and brassy', sing: (r) => mammothTrumpet(r, 440, 1.3, 0.6) },
  { id: 'mammoth-b', name: 'Mammoth, trumpet B', about: 'Deeper, longer and hoarser', sing: (r) => mammothTrumpet(r, 290, 1.8, 1) },
  { id: 'mammoth-rumble', name: 'Mammoth, rumble', about: 'How a calm herd keeps together', sing: (r) => [rumble(r, 52, 3)] },
  { id: 'mammoth-calf', name: 'Mammoth calf', about: 'A short, high trumpet', sing: (r) => mammothTrumpet(r, 680, 0.6, 0.4) },
  { id: 'griffin-a', name: 'Griffin A', about: 'Mostly eagle, with a growl under it', sing: (r) => griffin(r, 1150, 1, 0.5) },
  { id: 'griffin-b', name: 'Griffin B', about: 'Mostly lion, with a lower scream', sing: (r) => griffin(r, 720, 0.5, 1) },
  { id: 'northern-wolf-a', name: 'Northern wolf A', about: 'The approved howl, lower, very long, with echoes', sing: (r) => northernWolf(r, 390, 0) },
  { id: 'northern-wolf-b', name: 'Northern wolf B', about: 'The same with a second, deeper voice', sing: (r) => northernWolf(r, 390, 0.55) },
  { id: 'long-neck-a', name: 'Long neck A', about: 'A long gliding song, like a whale', sing: (r) => lakeSong(r, 190) },
  { id: 'long-neck-b', name: 'Long neck B', about: 'Two deep notes, like a horn in the fog', sing: (r) => lakeHorn(r, 92) },
  { id: 'lantern-a', name: 'Lantern beast A', about: 'A huge rattling croak, then bubbles', sing: mawCroak },
  { id: 'lantern-b', name: 'Lantern beast B', about: 'Soft glassy tones that lure', sing: mawLure },
  { id: 'grovewalker-a', name: 'Grovewalker A', about: 'A deep groan and creaking wood', sing: groveGroan },
  { id: 'grovewalker-b', name: 'Grovewalker B', about: 'A slow breath, a rumble and a creak', sing: groveBreath },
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
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
