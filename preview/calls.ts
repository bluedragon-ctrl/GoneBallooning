import type { CallId } from '../src/data/calls';
import { mix } from '../src/sim/math';
import type { Rng } from '../src/sim/random';
import { CALL_SOUNDS } from '../src/sound/callSounds';
import type { Curve, Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[] }

const near = (r: Rng, v: number, by = 0.07) => v * (1 + by * (2 * r() - 1));
const times = (c: Curve, by: number): Curve => (typeof c === 'number' ? c * by : c.map(([t, v]) => [t, v * by] as const));

/** The larynx sinks during the roar, so the resonances fall and then stay low. harsh = 0 to 1. */
function roar(r: Rng, pitch: number, harsh: number): Voice[] {
  const p = near(r, pitch), out: Voice[] = [], n = 1 + Math.floor(3 * r()), sink: Curve = [[0, 1.5], [0.4, 1.05], [0.9, 1], [1, 1.12]];
  for (let i = 0, at = 0; i < n; i++) {
    const long = near(r, i ? 1.3 : 2.1, 0.15);
    out.push({
      at, long, peak: i ? 0.8 : 1, pitch: times([[0, 0.72], [0.25, 1.05], [0.6, 1], [1, 0.66]], p), soft: 1500, rough: 0.02 + 0.06 * harsh, hoarse: 0.15 + 0.4 * harsh, breath: 0.05 + 0.13 * harsh,
      shake: [near(r, 19), 0.01, 0.12 + 0.3 * harsh], loud: [[0, 0], [0.18, 0.8], [0.45, 1], [0.8, 0.8], [1, 0]],
      throat: [[times(sink, 240), 90, 0.8], [times(sink, 470), 120, 1], [times(sink, 760), 160, 0.7], [times(sink, 1080), 200, 0.45], [times(sink, 1600), 300, 0.2]],
    });
    at += long + near(r, 0.35, 0.2);
  }
  return out;
}

const bark = (r: Rng): Voice[] => [{
  long: near(r, 0.3, 0.15), pitch: times([[0, 0.7], [0.2, 1.1], [1, 0.6]], near(r, 420)), soft: 2600, rough: 0.05, hoarse: 0.35, breath: 0.16, loud: [[0, 0], [0.08, 1], [0.4, 0.6], [1, 0]],
  throat: [[[[0, 700], [0.25, 1050], [1, 720]], 220, 1], [1900, 320, 0.6], [2900, 450, 0.25]],
}];

function mooseMoan(r: Rng, pitch: number): Voice[] {
  return [{
    long: near(r, 3, 0.15), pitch: times([[0, 0.72], [0.2, 0.95], [0.5, 1.12], [0.75, 1.02], [1, 0.6]], near(r, pitch)), soft: 1700, rough: 0.014, breath: 0.05, shake: [5, 0.012, 0.14],
    loud: [[0, 0], [0.15, 0.55], [0.5, 1], [0.8, 0.7], [1, 0]], throat: [[[[0, 300], [0.5, 520], [1, 340]], 110, 1], [980, 150, 0.55], [1750, 240, 0.4], [2500, 350, 0.15]],
  }];
}

function mooseGrunts(r: Rng): Voice[] {
  const p = near(r, 105), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(3 * r()); i < n; i++) {
    out.push({ at, long: near(r, 0.42, 0.1), peak: near(r, 0.92, 0.08), pitch: times([[0, 0.85], [0.35, 1.2], [1, 0.75]], p), soft: 1100, rough: 0.03, hoarse: 0.2, breath: 0.1, loud: [[0, 0], [0.15, 1], [0.5, 0.75], [1, 0]], throat: [[[[0, 300], [0.4, 470], [1, 280]], 100, 1], [820, 160, 0.6], [1500, 260, 0.25]] });
    at += near(r, 1.35, 0.15);
  }
  return out;
}

function boarGrunts(r: Rng): Voice[] {
  const p = near(r, 72), out: Voice[] = [];
  for (let i = 0, at = 0, n = 3 + Math.floor(4 * r()); i < n; i++) {
    const long = near(r, 0.21, 0.3);
    out.push({ at, long, peak: near(r, 0.75, 0.25), pitch: times([[0, 0.9], [0.4, 1.15], [1, 0.8]], near(r, p)), soft: 1500, rough: 0.09, hoarse: 0.3, breath: 0.28, loud: [[0, 0], [0.18, 1], [0.6, 0.7], [1, 0]], throat: [[near(r, 380), 130, 1], [near(r, 950), 220, 0.7], [2000, 400, 0.3]] });
    at += long + near(r, 0.24, 0.5);
  }
  return out;
}

function squeals(r: Rng): Voice[] {
  const p = near(r, 1), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(3 * r()); i < n; i++) {
    const long = near(r, 0.32, 0.4);
    out.push({ at, long, peak: near(r, 0.85, 0.15), pitch: times([[0, 620], [0.35, 1250], [0.7, 1120], [1, 700]], near(r, p, 0.12)), soft: 5000, rough: 0.03, hoarse: [[0, 0.4], [0.3, 0.05], [1, 0.4]], breath: 0.07, loud: [[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]], throat: [[1300, 400, 1], [2700, 500, 0.7], [4100, 700, 0.35]] });
    at += long + near(r, 0.16, 0.5);
  }
  return out;
}

function whistles(r: Rng, high: number, count: number, long: number): Voice[] {
  const p = near(r, high, 0.05), gap = near(r, 0.42, 0.2);
  return Array.from({ length: count }, (_, i) => ({ at: i * (long + gap), long: near(r, long, 0.05), peak: mix(1, 0.7, i / count), tones: [1, 0.12, 0.05], breath: 0.012, pitch: times([[0, 0.62], [0.2, 0.97], [0.55, 1], [1, 0.8]], p), loud: [[0, 0], [0.1, 0.9], [0.7, 1], [1, 0]] }));
}

/** Bubbling coos that run into each other, each phrase swelling to its highest one. */
function rookoo(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch), out: Voice[] = [];
  for (let phrase = 0, at = 0; phrase < 3; phrase++) {
    const n = 7 + Math.floor(3 * r());
    for (let i = 0; i < n; i++) {
      const up = i / (n - 1), top = Math.sin(Math.PI * up ** 1.4), long = mix(0.13, 0.27, up);
      out.push({ at, long: long * 1.25, peak: mix(0.4, 1, top), tones: [1, 0.22, 0.1, 0.04], rough: 0.012, breath: 0.02, shake: [near(r, 27), 0.03, 0.5], pitch: times([[0, 0.82], [0.4, 1.08], [1, 0.8]], p * mix(0.92, 1.22, top)), loud: [[0, 0], [0.3, 1], [0.6, 0.7], [1, 0]] });
      at += long;
    }
    at += 0.12;
  }
  return out;
}

const hiss = (r: Rng): Voice[] => [
  { long: 0.16, peak: 0.55, pitch: 300, breath: 0.9, soft: 2000, loud: [[0, 0], [0.3, 1], [1, 0]], throat: [[1100, 500, 1], [2300, 900, 0.5]] },
  { at: 0.2, long: near(r, 0.75, 0.12), pitch: 200, breath: 0.96, soft: 2000, loud: [[0, 0], [0.12, 1], [0.5, 0.6], [1, 0]], throat: [[[[0, 1300], [0.25, 2300], [1, 1500]], 700, 1], [3400, 1300, 0.5]] },
];

/** A heavy bird bursts up: beats that start fast and strong, then fade as it flies away. */
function wingBurst(r: Rng): Voice[] {
  const out: Voice[] = [];
  for (let i = 0, at = 0, n = 17 + Math.floor(5 * r()); i < n; i++) {
    const s = i / n, beat = near(r, mix(0.088, 0.125, s), 0.06);
    out.push({ at, long: beat * 0.85, peak: near(r, Math.min(1, 0.6 + 0.2 * i) * mix(1, 0.12, s), 0.12), pitch: 70, soft: 500, breath: 0.95, loud: [[0, 0], [0.2, 1], [0.5, 0.45], [1, 0]], throat: [[near(r, 260), 240, 1], [near(r, 850), 700, 0.6], [2600, 1800, 0.25]] });
    at += beat;
  }
  return out;
}

function jay(r: Rng): Voice[] {
  const p = near(r, 1), out: Voice[] = [];
  for (let i = 0, at = 0, n = 1 + Math.floor(2.5 * r()); i < n; i++) {
    const long = near(r, 0.52, 0.15);
    out.push({ at, long, peak: near(r, 0.9, 0.1), pitch: times([[0, 1250], [0.3, 1450], [1, 1050]], p), soft: 7000, rough: 0.1, hoarse: 0.5, breath: 0.42, shake: [near(r, 85), 0.05, 0.5], loud: [[0, 0], [0.08, 1], [0.75, 0.85], [1, 0]], throat: [[[[0, 1700], [0.4, 2100], [1, 1650]], 500, 1], [3200, 700, 0.8], [4800, 1100, 0.35]] });
    at += long + near(r, 0.22, 0.3);
  }
  return out;
}

/** Yelps that speed up a little and sink. */
function yelps(r: Rng, pitch: number, count: number, long: number, gap: number): Voice[] {
  const p = near(r, pitch), out: Voice[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    const s = i / count;
    out.push({ at, long: near(r, long), peak: mix(0.7, 1, Math.sin(Math.PI * Math.min(1, s + 0.2))), tones: [1, 0.4, 0.2, 0.08], rough: 0.014, hoarse: 0.12, breath: 0.03, pitch: times([[0, 0.72], [0.25, 1.06], [0.5, 1], [1, 0.7]], p * mix(1.04, 0.9, s)), loud: [[0, 0], [0.2, 1], [0.6, 0.75], [1, 0]] });
    at += near(r, mix(long + gap, long + 0.6 * gap, s), 0.05);
  }
  return out;
}

function bugle(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch, 0.05), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(3 * r()); i < n; i++) {
    const long = near(r, 0.27, 0.15);
    out.push({ at, long, peak: near(r, 0.88, 0.12), pitch: times([[0, 0.8], [0.25, 1], [0.7, 1.05], [1, 0.88]], p * (i % 2 ? 1.09 : 1)), soft: 2600, rough: 0.008, breath: 0.03, loud: [[0, 0], [0.2, 0.9], [0.6, 1], [1, 0]], throat: [[p * 1.05, 220, 1], [p * 2.1, 300, 0.45], [p * 3.2, 450, 0.2]] });
    at += long + near(r, 0.1, 0.3);
  }
  return out;
}

function sealMoan(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch), long = near(r, 2.4, 0.2), up = near(r, 0.4, 0.2);
  return [{ long, pitch: times([[0, 0.7], [up, 1.12], [up + 0.2, 1.05], [1, 0.62]], p), tones: [1, 0.35, 0.2, 0.08, 0.04], rough: 0.012, hoarse: [[0, 0.2], [0.4, 0], [0.8, 0.1], [1, 0.3]], breath: 0.03, shake: [5.5, 0.012, 0.18], loud: [[0, 0], [0.25, 0.7], [0.5, 1], [0.8, 0.6], [1, 0]], throat: [[[[0, 380], [0.45, 620], [1, 400]], 260, 1], [1150, 320, 0.4], [2300, 500, 0.15]] }];
}

/** Dry claps of the bill: hesitant, then faster, then slowing down. tone = pitch of the hollow bill, Hz. */
function clatter(r: Rng, tone: number): Voice[] {
  const out: Voice[] = [], t = near(r, tone, 0.08), whole = near(r, 3.4, 0.15);
  for (let at = 0; at < whole;) {
    const s = at / whole, swell = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * s));
    out.push({ at, long: 0.045, peak: near(r, mix(0.3, 1, swell), 0.15), pitch: 180, soft: 6000, breath: 0.85, loud: [[0, 1], [0.12, 0.6], [0.4, 0.12], [1, 0]], throat: [[near(r, t, 0.03), 110, 1], [near(r, 2.3 * t, 0.03), 260, 0.8], [near(r, 4.1 * t, 0.03), 600, 0.35]] });
    at += near(r, mix(0.16, 0.083, Math.min(1, 2.2 * swell)), 0.07);
  }
  return out;
}

const d = (id: string, name: string, about: string, sing: Call['sing']): Call => ({ id, name, about, sing });

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  d('stag-a', 'Stag, roar A', 'Clear and drawn out, about 110 Hz', (r) => roar(r, 110, 0.1)),
  d('stag-b', 'Stag, roar B', 'Deeper and hoarse, about 80 Hz', (r) => roar(r, 80, 0.9)),
  d('deer-bark', 'Deer, bark', 'One short, hoarse warning', bark),
  d('moose-a', 'Moose cow, moan A', 'Long and nasal, about 240 Hz', (r) => mooseMoan(r, 240)),
  d('moose-b', 'Moose cow, moan B', 'The same, lower, about 170 Hz', (r) => mooseMoan(r, 170)),
  d('moose-bull', 'Moose bull, grunts', 'A few short, deep grunts', mooseGrunts),
  d('boar', 'Wild boar, grunts', 'Low, rough and busy', boarGrunts),
  d('piglet', 'Piglets, squeals', 'Short and high', squeals),
  d('marmot-a', 'Marmot, whistle A', 'A row of sharp whistles, about 2700 Hz', (r) => whistles(r, 2700, 4 + Math.floor(4 * r()), 0.17)),
  d('marmot-b', 'Marmot, whistle B', 'One or two longer ones, about 2200 Hz', (r) => whistles(r, 2200, 1 + Math.floor(2 * r()), 0.42)),
  d('grouse-a', 'Black grouse, bubbling A', 'Rolling coos, about 480 Hz', (r) => rookoo(r, 480)),
  d('grouse-b', 'Black grouse, bubbling B', 'The same, lower, about 360 Hz', (r) => rookoo(r, 360)),
  d('grouse-hiss', 'Black grouse, hiss', 'A short sneeze, then a long hiss', hiss),
  d('wings', 'Grouse and capercaillie, wings', 'Heavy wing beats as one bursts up', wingBurst),
  d('jay', 'Jay', 'A harsh screech, once or more', jay),
  d('eagle-lake-a', 'Fishing eagle A', 'A row of yelps, about 1500 Hz', (r) => yelps(r, 1500, 7 + Math.floor(5 * r()), 0.13, 0.13)),
  d('eagle-lake-b', 'Fishing eagle B', 'The same, lower, about 1050 Hz', (r) => yelps(r, 1050, 7 + Math.floor(5 * r()), 0.15, 0.14)),
  d('eagle-gold', 'Golden eagle', 'Two to four thin, lonely yelps, about 1900 Hz', (r) => yelps(r, 1900, 2 + Math.floor(3 * r()), 0.24, 0.5)),
  d('swan-a', 'Swan A', 'Bright bugle notes, about 720 Hz', (r) => bugle(r, 720)),
  d('swan-b', 'Swan B', 'The same, lower, about 500 Hz', (r) => bugle(r, 500)),
  d('seal-a', 'Seal, moan A', 'A long song-like moan, about 410 Hz', (r) => sealMoan(r, 410)),
  d('seal-b', 'Seal, moan B', 'The same, lower, about 270 Hz', (r) => sealMoan(r, 270)),
  d('stork-a', 'Stork, bill A', 'Fast clatter, light and dry', (r) => clatter(r, 1100)),
  d('stork-b', 'Stork, bill B', 'The same, deeper and more wooden', (r) => clatter(r, 700)),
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
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
