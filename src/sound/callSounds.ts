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

/** The larynx sinks during the roar, so the resonances fall and then stay low. */
function roar(r: Rng): Voice[] {
  const p = near(r, 110), out: Voice[] = [], n = 1 + Math.floor(3 * r()), sink: Curve = [[0, 1.5], [0.4, 1.05], [0.9, 1], [1, 1.12]];
  for (let i = 0, at = 0; i < n; i++) {
    const long = near(r, i ? 1.3 : 2.1, 0.15);
    out.push({
      at, long, peak: i ? 0.8 : 1, pitch: times([[0, 0.72], [0.25, 1.05], [0.6, 1], [1, 0.66]], p), soft: 1500, rough: 0.026, hoarse: 0.19, breath: 0.063,
      shake: [near(r, 19), 0.01, 0.15], loud: [[0, 0], [0.18, 0.8], [0.45, 1], [0.8, 0.8], [1, 0]],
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

/** size = of the resonances, more for a smaller animal. */
function boarGrunts(r: Rng, pitch = 72, size = 1): Voice[] {
  const p = near(r, pitch), out: Voice[] = [];
  for (let i = 0, at = 0, n = 3 + Math.floor(4 * r()); i < n; i++) {
    const long = near(r, 0.21, 0.3);
    out.push({ at, long, peak: near(r, 0.75, 0.25), pitch: times([[0, 0.9], [0.4, 1.15], [1, 0.8]], near(r, p)), soft: 1500, rough: 0.09, hoarse: 0.3, breath: 0.28, loud: [[0, 0], [0.18, 1], [0.6, 0.7], [1, 0]], throat: [[near(r, 380) * size, 130, 1], [near(r, 950) * size, 220, 0.7], [2000 * size, 400, 0.3]] });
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

/** The approved howl, larger and slower, with its own echoes from the forest. */
function northernWolf(r: Rng, high: number): Voice[] {
  const p = near(r, high, 0.04), long = near(r, 5.2, 0.1);
  return [...howl(r, 0, p, long, 1), ...howl(r, 1.3, p * 0.995, long, 0.16), ...howl(r, 2.7, p * 0.99, long, 0.07)];
}

/** Long glides under water, as whales sing. */
function lakeSong(r: Rng, pitch: number): Voice[] {
  const p = near(r, pitch), long = near(r, 3.8, 0.12), song = (at: number, by: number, peak: number): Voice => ({
    at, long, peak, tones: [1, 0.4, 0.22, 0.08, 0.03], rough: 0.003, breath: 0.012, pitch: times([[0, 0.7], [0.3, 1], [0.55, 1.5], [0.7, 1.42], [1, 0.62]], p * by), shake: [4.2, 0.012, 0.15], loud: [[0, 0], [0.2, 0.7], [0.55, 1], [0.8, 0.6], [1, 0]],
  });
  return [song(0, 1, 1), song(0.9, 0.995, 0.22), song(1.9, 0.99, 0.09)];
}

function bubbles(r: Rng, from: number, until: number, count: number, peak: number): Voice[] {
  return Array.from({ length: count }, () => {
    const p = mix(260, 900, r() ** 1.5);
    return { at: mix(from, until, r()), long: near(r, 0.07, 0.35), peak: peak * mix(0.4, 1, r()), tones: [1, 0.08], pitch: [[0, p], [1, 1.7 * p]] as Curve, loud: [[0, 0], [0.15, 1], [1, 0]] as Curve };
  });
}

/** Soft and glassy, to lure: a few slow tones that beat against each other, over bubbles. */
function lure(r: Rng): Voice[] {
  const p = near(r, 330, 0.05), out: Voice[] = [];
  [1, 1.2, 0.9].forEach((by, i) => [1, 1.013].forEach((off) => out.push({ at: i * 1.15, long: 2.1, peak: 0.55, tones: [1, 0.05, 0.16, 0.02, 0.05], pitch: times([[0, 0.97], [0.3, 1], [1, 0.96]], p * by * off), shake: [3, 0.004, 0.25], loud: [[0, 0], [0.3, 1], [1, 0]] })));
  return [...out, { long: 4.2, peak: 0.35, pitch: near(r, 62), soft: 700, rough: 0.03, breath: 0.05, shake: [7, 0.01, 0.6], throat: [[160, 60, 1], [360, 110, 0.6]] }, ...bubbles(r, 0.4, 4.2, 9, 0.25)];
}

/** Old wood that bends: slow cracks that run together. */
function creak(r: Rng, at: number, long: number, tone: number, peak: number): Voice {
  return { at, long, peak, pitch: times([[0, 0.5], [0.4, 1.3], [0.75, 1], [1, 0.45]], near(r, 34, 0.2)), soft: 6000, rough: 0.1, breath: 0.05, loud: [[0, 0], [0.2, 0.7], [0.6, 1], [1, 0]], throat: [[[[0, tone], [0.5, 1.2 * tone], [1, 0.95 * tone]], 70, 1], [2.3 * tone, 150, 0.6], [4.1 * tone, 350, 0.3]] };
}

function groveBreath(r: Rng): Voice[] {
  const inLong = near(r, 1.4, 0.1), air = (at: number, long: number, from: number, to: number, peak: number): Voice => ({ at, long, peak, pitch: 60, soft: 500, breath: 0.95, loud: [[0, 0], [0.35, 1], [1, 0]], throat: [[[[0, from], [1, to]], 260, 1], [[[0, 2.6 * from], [1, 2.6 * to]], 600, 0.4]] });
  return [air(0, inLong, 320, 620, 0.35), air(inLong + 0.2, 2.8, 560, 230, 0.8), rumble(r, 58, 2.6, inLong + 0.2, 0.75), creak(r, 0.2, 1.1, near(r, 380, 0.15), 0.3)];
}

/** Brassy, bursting up from a low start and held at full strength. high = the held note, Hz; chest = loudness of the rumble below it. */
function mammothTrumpet(r: Rng, high: number, long: number, harsh: number, chest: number): Voice[] {
  const p = near(r, high), l = near(r, long, 0.12), hold = near(r, 0.68, 0.1);
  return [
    { long: l, pitch: times([[0, 0.55], [0.1, 0.94], [0.25, 1], [hold, 1.05], [1, 0.6]], p), soft: 5000, rough: 0.03 * harsh, hoarse: [[0, 0.4], [0.2, 0.18 * harsh], [0.7, 0.22 * harsh], [1, 0.5]], breath: [[0, 0.2], [0.15, 0.07], [1, 0.2]], shake: [near(r, 27), 0.02, 0.3 * harsh],
      loud: [[0, 0], [0.07, 0.85], [0.25, 1], [0.85, 0.95], [1, 0]], throat: [[[[0, 1.2 * p], [0.25, 2.1 * p], [1, 1.3 * p]], 260, 1], [[[0, 700], [0.3, 1050], [1, 750]], 340, 1], [1900, 550, 0.6], [3200, 900, 0.25]] },
    { at: 0.05, long: l, peak: chest, pitch: near(r, 58), soft: 900, rough: 0.04, breath: 0.08, throat: [[150, 80, 0.8], [330, 130, 1], [700, 200, 0.4]] },
  ];
}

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

/** A bell that swings: its strokes come in pairs, swell and fade away. */
function swinging(r: Rng, pitch: number): Voice[] {
  const loud = [0.35, 0.6, 0.85, 1, 0.95, 0.75, 0.5, 0.28];
  return loud.flatMap((l, i) => stroke(r, i * 0.62 + (i % 2 ? 0.07 : 0), pitch, 0.8, l, mix(0.5, 1, l)));
}

function pair(r: Rng): Voice[] {
  const p = 430, high = p * 1.335;
  return Array.from({ length: 8 }, (_, i) => stroke(r, i * 0.58 + 0.03 * r(), i % 2 ? p : high, 0.75, i % 2 ? 1 : 0.8)).flat();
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
  stag: roar,
  bark,
  mooseCow: (r) => mooseMoan(r, 170),
  boar: (r) => boarGrunts(r),
  piglet: squeals,
  marmot: (r) => whistles(r, 2200, 1 + Math.floor(2 * r()), 0.42),
  grouse: (r) => rookoo(r, 480),
  hiss,
  jay,
  fishingEagle: (r) => yelps(r, 1050, 7 + Math.floor(5 * r()), 0.15, 0.14),
  goldenEagle: (r) => yelps(r, 1900, 2 + Math.floor(3 * r()), 0.24, 0.5),
  swan: (r) => bugle(r, 500),
  seal: (r) => sealMoan(r, 270),
  stork: (r) => clatter(r, 700),
  mooseBull: (r) => mooseGrunts(r, 80, 0.32, 340),
  mooseBullNasal: (r) => mooseGrunts(r, 140, 0.45, 520),
  wings: (r) => wingBurst(r, 0.066, 190, 0.35),
  heavyWings: (r) => wingBurst(r, 0.115, 130, 1),
  mammothRumble: (r) => [rumble(r, 52, 3)],
  mammothTrumpet: (r) => mammothTrumpet(r, 215, 2, 1, 0.3),
  mammothTrumpetDeep: (r) => mammothTrumpet(r, 155, 2.4, 1.2, 0.6),
  mammothCalf: (r) => mammothTrumpet(r, 470, 0.75, 0.5, 0.08),
  mammothCalfDeep: (r) => mammothTrumpet(r, 340, 0.9, 0.6, 0.12),
  griffin: (r) => griffin(r, 720, 0.5, 1),
  northernWolf: (r) => northernWolf(r, 390),
  longNeck: (r) => lakeSong(r, 190),
  lanternBeast: lure,
  grovewalker: groveBreath,
  henCluck: (r) => clucks(r),
  henCackle: cackle,
  cockBright: (r) => crow(r, 760, 0.12),
  cockHoarse: (r) => crow(r, 560, 0.35),
  dogLarge: (r) => woofs(r, 260, 1),
  dogSmall: (r) => woofs(r, 430, 1.35),
  goatSoft: (r) => [bleat(r, 250, 0.75, 1.12)],
  goatNasal: (r) => [nasalBleat(r)],
  pigCalm: (r) => boarGrunts(r, 105, 1.2),
  pigSqueal: gruntsAndSqueal,
  bellSmall: (r) => stroke(r, 0, 640, 0.8),
  bellMiddle: (r) => stroke(r, 0, 430, 1),
  bellDeep: (r) => stroke(r, 0, 290, 1.25),
  ringSmall: (r) => swinging(r, 640),
  ringMiddle: (r) => swinging(r, 430),
  ringDeep: (r) => swinging(r, 290),
  bellPair: pair,
};

/** One call. The same number always gives the same call; other numbers give other animals of the kind. */
export function render(sing: Sing, turn: number, rate: number): Float32Array<ArrayBuffer> {
  const r = mulberry(turn * 7919 + 17);
  return together(sing(r), rate, r);
}
