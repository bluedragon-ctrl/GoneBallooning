import type { CallId } from '../data/calls';
import { mix } from '../sim/math';
import { mulberry, type Rng } from '../sim/random';
import { together, type Curve, type Voice } from './speak';

/** How each animal call sounds. The user has approved every one by ear: change none without letting them listen again, on /preview/calls.html. */

const near = (r: Rng, v: number, by = 0.07) => v * (1 + by * (2 * r() - 1));
/** All of a curve higher or lower. */
const times = (c: Curve, by: number): Curve => (typeof c === 'number' ? c * by : c.map(([t, v]) => [t, v * by] as const));

function bleat(r: Rng, pitch: number, long: number, size: number): Voice {
  return {
    long: near(r, long, 0.18), pitch: times([[0, 0.9], [0.15, 1.08], [0.6, 1], [1, 0.84]], near(r, pitch)), soft: 2600, rough: 0.025, breath: 0.07,
    shake: [near(r, 8.5, 0.12), 0.045, 0.62], loud: [[0, 0], [0.07, 0.8], [0.3, 1], [0.75, 0.75], [1, 0]],
    throat: [[[[0, 420 * size], [0.15, 760 * size], [1, 640 * size]], 130, 1], [1650 * size, 200, 0.9], [2550 * size, 280, 0.6], [3500 * size, 400, 0.3]],
  };
}

function moo(r: Rng): Voice {
  const open: Curve = [[0, 0.04], [0.22, 0.12], [0.45, 1], [0.85, 0.8], [1, 0.1]];
  return {
    long: near(r, 1.9, 0.12), pitch: times([[0, 88], [0.25, 104], [0.5, 142], [0.8, 134], [1, 92]], near(r, 1.12)), soft: 900, rough: 0.012, breath: 0.03,
    loud: [[0, 0], [0.12, 0.6], [0.5, 1], [0.82, 0.8], [1, 0]],
    throat: [[[[0, 210], [0.5, 330], [1, 230]], 90, 1], [[[0, 560], [0.5, 760], [1, 600]], 130, open], [1250, 180, times(open, 0.6)], [2050, 260, times(open, 0.3)]],
  };
}

/** high = its highest note, Hz; tremble = 0 to 1. */
function whinny(r: Rng, high: number, tremble: number): Voice[] {
  const p = near(r, high), long = near(r, 1.7, 0.12);
  return [
    { long, pitch: times([[0, 0.66], [0.12, 1], [0.35, 0.93], [0.7, 0.64], [0.9, 0.38], [1, 0.26]], p), soft: 2400, rough: 0.025, breath: [[0, 0.14], [0.6, 0.1], [1, 0.3]], second: [[[0, 1.7 * p], [0.3, 1.85 * p], [1, 1.4 * p]], 0.06],
      shake: [near(r, 8.5, 0.08), 0.06 * tremble, 0.8 * tremble], loud: [[0, 0], [0.08, 0.9], [0.4, 1], [0.8, 0.6], [1, 0]],
      throat: [[620, 240, 1], [1350, 300, 0.8], [2350, 420, 0.4], [3400, 600, 0.15]] },
    { at: long + 0.05, long: 0.45, pitch: 0.19 * p, soft: 1000, rough: 0.05, breath: 0.3, shake: [14, 0.02, 0.8], loud: [[0, 0], [0.2, 1], [1, 0]], throat: [[380, 150, 1], [1000, 250, 0.5], [2100, 400, 0.2]], peak: 0.3 },
  ];
}

const snort = (r: Rng): Voice[] => [{
  long: near(r, 0.85), pitch: 60, soft: 500, breath: 0.94, shake: [near(r, 23), 0, 0.85], loud: [[0, 0], [0.07, 1], [0.35, 0.7], [1, 0]],
  throat: [[[[0, 900], [1, 520]], 700, 1], [2300, 1400, 0.45], [4200, 2200, 0.2]],
}];

/** A hoarse, low start, a quick rise to one long steady note, and a fall at the end: a curve measured on a real wolf. high = the steady note, Hz. */
function howl(r: Rng, at: number, high: number, long: number, peak: number): Voice[] {
  const up = near(r, 0.13, 0.2), sinks = near(r, 0.62, 0.12);
  return [
    { at, long: 0.4, peak: 0.4 * peak, pitch: [[0, 0.4 * high], [0.5, 0.48 * high], [1, 0.72 * high]], soft: 1800, rough: 0.04, breath: 0.2, loud: [[0, 0], [0.25, 1], [0.6, 0.6], [1, 0]], throat: [[high, 0.5 * high, 1], [2 * high, 0.6 * high, 0.3]] },
    { at: at + 0.1, long, peak, tones: [1, 0.17, 0.08, 0.04, 0.01], rough: 0.002, breath: [[0, 0.03], [0.12, 0.006], [0.9, 0.008], [1, 0.03]],
      pitch: times([[0, 0.5], [up, 1], [sinks, 1], [0.78, 0.94], [0.87, 0.82], [1, 0.72]], high), shake: [3.5, 0.004, 0.08],
      loud: [[0, 0], [0.1, 0.9], [0.3, 0.7], [0.62, 0.7], [0.76, 1], [0.92, 0.8], [1, 0]] },
  ];
}

const pack = (r: Rng, high: number): Voice[] => [...howl(r, 0, near(r, high), 3.36, 1), ...howl(r, 1.2, near(r, high * 1.16), 3.04, 0.7), ...howl(r, 2.16, near(r, high * 0.86), 3.36, 0.65), ...howl(r, 3.2, near(r, high * 1.26), 2.4, 0.4)];

function quacks(r: Rng): Voice[] {
  const count = 4 + Math.floor(4 * r()), p = near(r, 1), out: Voice[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    const fade = i / count, long = near(r, mix(i ? 0.17 : 0.25, 0.1, fade), 0.08);
    out.push({
      at, long, pitch: times([[0, 235], [0.25, 290], [1, 215]], p * mix(1.05, 0.9, fade)), soft: 5500, rough: 0.03, hoarse: 0.25, breath: 0.08, loud: [[0, 0], [0.12, 1], [0.6, 0.8], [1, 0]], peak: mix(1, 0.4, fade),
      throat: [[[[0, 800], [0.3, 1250], [1, 950]], 190, 1], [2350, 260, 0.95], [3400, 400, 0.45], [5200, 700, 0.15]],
    });
    at += long + near(r, 0.1, 0.15);
  }
  return out;
}

function honks(r: Rng): Voice[] {
  const p = near(r, 1), out: Voice[] = [];
  for (let i = 0, at = 0, n = 2 + Math.floor(2 * r()); i < n; i++) {
    const long = near(r, i ? 0.19 : 0.33, 0.12);
    out.push({
      at, long, pitch: times([[0, 330], [0.22, 390], [0.3, 590], [0.7, 560], [0.8, 400], [1, 340]], p * (i ? 0.93 : 1)), soft: 4200, rough: 0.025, hoarse: [[0, 0.5], [0.3, 0.1], [0.7, 0.15], [1, 0.5]], breath: 0.06,
      loud: [[0, 0], [0.15, 0.8], [0.5, 1], [1, 0]], throat: [[1150, 240, 1], [1900, 300, 0.7], [3000, 450, 0.4]], peak: i ? 0.75 : 1,
    });
    at += long + near(r, 0.08, 0.3);
  }
  return out;
}

function trumpet(r: Rng): Voice[] {
  const p = near(r, 1), call = (at: number, by: number, long: number, peak: number): Voice => ({
    at, long, peak, pitch: times([[0, 560], [0.3, 640], [0.4, 860], [0.8, 820], [1, 640]], p * by), soft: 4500, rough: 0.012, breath: 0.04, shake: [27, 0.025, 0.7],
    loud: [[0, 0], [0.12, 0.6], [0.45, 1], [0.85, 0.8], [1, 0]], throat: [[900, 260, 1], [1700, 300, 0.75], [2600, 420, 0.4], [3500, 600, 0.15]],
  });
  const first = near(r, 0.75, 0.12);
  return r() < 0.6 ? [call(0, 1, first, 1), call(first + 0.16, 1.22, 0.42, 0.7)] : [call(0, 1, first, 1)];
}

const hoot = (at: number, long: number, pitch: Curve, peak = 1, shake?: Voice['shake']): Voice => ({ at, long, pitch, peak, shake, tones: [1, 0.07, 0.03], breath: 0.012, loud: [[0, 0], [0.2, 0.9], [0.65, 1], [1, 0]] });

function eagleOwl(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch);
  return [hoot(0, 0.5, [[0, p * 0.92], [0.35, p * 1.06], [1, p * 0.9]]), hoot(0.6, 0.24, [[0, p * 0.88], [1, p * 0.78]], 0.45)];
}

/** waver = how much the last hoot shakes, 0 to 1. */
function tawnyOwl(r: Rng, pitch: number, waver: number): Voice[] {
  const p = near(r, pitch, 0.05);
  return [
    hoot(0, 0.95, [[0, p * 0.88], [0.3, p * 1.04], [1, p * 0.92]]),
    hoot(1.75, 0.12, p * 0.9, 0.35),
    hoot(2.1, 1.4, [[0, p * 0.92], [0.4, p * 1.03], [1, p * 0.88]], 0.95, [near(r, 9), 0.01, waver]),
  ];
}

function croaks(r: Rng): Voice[] {
  const p = near(r, 1, 0.1), n = 2 + Math.floor(2 * r()), out: Voice[] = [];
  for (let i = 0, at = 0; i < n; i++) {
    const long = near(r, 0.34, 0.12);
    out.push({
      at, long, pitch: times([[0, 225], [0.3, 265], [1, 190]], p), soft: 3600, rough: 0.06, hoarse: 0.55, breath: 0.16, shake: [48, 0.03, 0.55], loud: [[0, 0], [0.12, 1], [0.6, 0.85], [1, 0]],
      throat: [[[[0, 850], [0.35, 1250], [1, 900]], 260, 1], [1850, 320, 0.7], [2900, 500, 0.3]], peak: near(r, 0.9, 0.1),
    });
    at += long + near(r, 0.22, 0.2);
  }
  return out;
}

/** Short motifs, each repeated a few times before the next, without a pause for breath. */
function skylark(r: Rng): Voice[] {
  const out: Voice[] = [];
  for (let at = 0; at < 7;) {
    const from = mix(2400, 5200, r()), to = Math.min(6400, Math.max(2000, from * mix(0.65, 1.5, r()))), bend = mix(0.85, 1.2, r()), long = mix(0.035, 0.12, r() ** 1.5), gap = mix(0.012, 0.045, r()), loud = mix(0.45, 1, r());
    const buzz = r() < 0.25;
    for (let k = 2 + Math.floor((buzz ? 9 : 6) * r()); k > 0; k--, at += long + gap) out.push({
      at, long, tones: [1, 0.05], pitch: [[0, from], [0.5, ((from + to) / 2) * bend], [1, to]], loud: [[0, 0], [0.3, 1], [0.7, 0.8], [1, 0]], peak: loud * near(r, 0.92, 0.08), shake: buzz ? [70, 0.05, 0.3] : undefined,
    });
  }
  return out;
}

type Sing = (r: Rng) => Voice[];

export const CALL_SOUNDS: Readonly<Record<CallId, Sing>> = {
  sheep: (r) => [bleat(r, 165, 0.95, 1)],
  lamb: (r) => [bleat(r, 340, 0.62, 1.25)],
  cow: (r) => [moo(r)],
  whinny: (r) => whinny(r, 620, 0.5),
  snort,
  wolf: (r) => howl(r, 0, near(r, 530, 0.05), near(r, 3.04, 0.15), 1),
  pack: (r) => pack(r, 510),
  eagleOwl: (r) => eagleOwl(r, 240),
  tawnyOwl: (r) => tawnyOwl(r, 500, 0.4),
  raven: croaks,
  duck: quacks,
  goose: honks,
  crane: trumpet,
  skylark,
};

/** One call. The same number always gives the same call; other numbers give other animals of the kind. */
export function render(sing: Sing, turn: number, rate: number): Float32Array<ArrayBuffer> {
  const r = mulberry(turn * 7919 + 17);
  return together(sing(r), rate, r);
}
