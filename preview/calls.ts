import type { CallId } from '../src/data/calls';
import { mix } from '../src/sim/math';
import type { Rng } from '../src/sim/random';
import { CALL_SOUNDS } from '../src/sound/callSounds';
import type { Curve, Voice } from '../src/sound/speak';

export interface Call { id: string; name: string; about: string; sing: (r: Rng) => Voice[] }

const near = (r: Rng, v: number, by = 0.07) => v * (1 + by * (2 * r() - 1));
const times = (c: Curve, by: number): Curve => (typeof c === 'number' ? c * by : c.map(([t, v]) => [t, v * by] as const));

/** Nasal and short, each sinking. */
function mooseGrunts(r: Rng, pitch: number, long: number, nose: number): Voice[] {
  const p = near(r, pitch), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(3 * r()); i < n; i++) {
    out.push({ at, long: near(r, long, 0.1), peak: near(r, 0.92, 0.08), pitch: times([[0, 1.02], [0.25, 1.12], [1, 0.72]], p), soft: 1500, rough: 0.025, hoarse: 0.12, breath: 0.07, loud: [[0, 0], [0.1, 1], [0.5, 0.7], [1, 0]], throat: [[[[0, 0.8 * nose], [0.3, nose], [1, 0.65 * nose]], 110, 1], [2.1 * nose, 180, 0.6], [3.4 * nose, 300, 0.25]] });
    at += near(r, 1.6, 0.15);
  }
  return out;
}

/** A heavy bird bursts up and flies away. beat = seconds from one wing beat to the next at first; air = how much the feathers hiss, 0 to 1. */
function wingBurst(r: Rng, beat: number, low: number, air: number): Voice[] {
  const out: Voice[] = [], whole = near(r, 1.7, 0.1);
  for (let at = 0, i = 0; at < whole; i++) {
    const s = at / whole, step = near(r, beat * mix(1, 1.3, s), 0.05), loud = Math.min(1, 0.55 + 0.15 * i) * mix(1, 0.1, s ** 0.8);
    out.push({ at, long: step * 1.3, peak: near(r, loud, 0.1), pitch: 60, soft: 300, breath: 0.96, loud: [[0, 0], [0.3, 1], [0.6, 0.4], [1, 0]], throat: [[near(r, low), low, 1], [near(r, 3.2 * low), 2.5 * low, 0.45], [3200, 1800, 0.3 * air]] });
    at += step;
  }
  return out;
}

const d = (id: string, name: string, about: string, sing: Call['sing']): Call => ({ id, name, about, sing });

/** Calls for the user to judge, best in two or three versions each. Once approved they move to src/sound/callSounds.ts. */
export const DRAFTS: readonly Call[] = [
  d('moose-bull-2a', 'Moose bull, grunts A', 'Deeper and shorter, about 80 Hz', (r) => mooseGrunts(r, 80, 0.32, 340)),
  d('moose-bull-2b', 'Moose bull, grunts B', 'Higher and more nasal, about 140 Hz', (r) => mooseGrunts(r, 140, 0.45, 520)),
  d('wings-2a', 'Grouse and capercaillie, wings A', 'A fast, soft whirr', (r) => wingBurst(r, 0.066, 190, 0.35)),
  d('wings-2b', 'Grouse and capercaillie, wings B', 'Slower, heavy flaps with hissing feathers', (r) => wingBurst(r, 0.115, 130, 1)),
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
};
export const IN_GAME: readonly Call[] = Object.entries(CALL_SOUNDS).map(([id, sing]) => ({ id, name: NAMES[id as CallId], about: 'Approved, in the game', sing }));
