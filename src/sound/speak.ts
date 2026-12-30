import { mix } from '../sim/math';
import type { Rng } from '../sim/random';

/**
 * Makes animal voices in code, without recordings. A voice is a source (vocal cords or a whistle) that is shaped by
 * the resonances of throat and mouth, with roughness and breath, as in studies of animal voices.
 */

/** A number, or points [share of the length, value] with smooth ways between them. */
export type Curve = number | readonly (readonly [at: number, value: number])[];

export interface Voice {
  /** Seconds from the start of the call. */
  at?: number;
  long: number;
  /** Hz. */
  pitch: Curve;
  loud?: Curve;
  /** A whistle: loudness of each harmonic. Without it the source is vocal cords, rich in harmonics. */
  tones?: readonly number[];
  /** Vocal cords: harmonics fade above this many Hz. Lower sounds softer. */
  soft?: number;
  /** Resonances: Hz, width in Hz, loudness. */
  throat?: readonly (readonly [hz: Curve, width: number, loud: Curve])[];
  /** Noise in the source, 0 to 1. */
  breath?: Curve;
  /** Every cycle differs a little from the last, 0 to about 0.1. */
  rough?: number;
  /** Every second cycle is weaker, 0 to 1: a hoarse voice, an octave lower. */
  hoarse?: Curve;
  /** Shaking of the voice: times per second, share of the pitch, share of the loudness. */
  shake?: readonly [rate: number, pitch: number, loud: number];
  /** A second, unrelated tone in Hz and its loudness, as in a whinny. */
  second?: readonly [hz: Curve, loud: number];
  /** Metal, not a throat: its pitch never wanders. */
  still?: boolean;
  /** Peak next to the other voices of the call. */
  peak?: number;
}

function read(c: Curve, t: number): number {
  if (typeof c === 'number') return c;
  if (t <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) if (t < c[i][0]) {
    const s = (t - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
    return mix(c[i - 1][1], c[i][1], s * s * (3 - 2 * s));
  }
  return c[c.length - 1][1];
}

/** Takes the corner off the jump of a sawtooth, so that high notes do not ring falsely. */
function corner(p: number, dp: number): number {
  if (p < dp) return -((1 - p / dp) ** 2);
  if (p > 1 - dp) return ((p - 1) / dp + 1) ** 2;
  return 0;
}

const SWELL: Curve = [[0, 0], [0.12, 1], [0.7, 0.85], [1, 0]];

function speak(v: Voice, rate: number, r: Rng): Float32Array<ArrayBuffer> {
  const n = Math.floor(v.long * rate), out = new Float32Array(n), throat = v.throat ?? [], a = new Float64Array(throat.length), b = new Float64Array(throat.length);
  const soft = v.soft ?? 2500, wander = 2 + 2 * r(), from = 6 * r(), shaken = 6 * r();
  let phase = 0, other = 0, odd = false, pitchOff = 1, loudOff = 1, low = 0, last = 0, shakePhase = shaken, peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const t = i / n, s = i / rate, [sr, sp, sl] = v.shake ?? [0, 0, 0];
    shakePhase += (2 * Math.PI * sr * (1 + 0.12 * Math.sin(5.3 * s + from))) / rate;
    const hz = read(v.pitch, t) * (1 + (v.still ? 0 : 0.008) * Math.sin(2 * Math.PI * wander * s + from)) * (1 + sp * Math.sin(shakePhase)) * pitchOff, dp = hz / rate;
    phase += dp;
    if (phase >= 1) {
      phase -= 1;
      odd = !odd;
      pitchOff = 1 + (v.rough ?? 0) * (2 * r() - 1);
      loudOff = 1 - 4 * (v.rough ?? 0) * r();
    }
    let x = 0;
    if (v.tones) for (let k = 0; k < v.tones.length; k++) { if (hz * (k + 1) < rate * 0.45) x += v.tones[k] * Math.sin(2 * Math.PI * (k + 1) * phase); }
    else {
      const w = 1 - Math.exp((-2 * Math.PI * soft) / rate);
      low += w * (2 * phase - 1 - corner(phase, dp) - low);
      x = low;
    }
    x *= loudOff * (odd ? 1 - read(v.hoarse ?? 0, t) : 1);
    if (v.second) {
      other = (other + read(v.second[0], t) / rate) % 1;
      x += v.second[1] * Math.sin(2 * Math.PI * other);
    }
    const breath = read(v.breath ?? 0, t);
    if (breath) x = x * (1 - breath) + breath * (2 * r() - 1);
    if (throat.length) {
      let y = 0;
      for (let k = 0; k < throat.length; k++) { // a filter that stays stable while its pitch moves
        const [f, width, loud] = throat[k], hzk = Math.min(read(f, t), rate * 0.45), g = Math.tan((Math.PI * hzk) / rate), q = width / hzk;
        const band = (a[k] + g * (x - b[k])) / (1 + g * (g + q)), deep = b[k] + g * band;
        a[k] = 2 * band - a[k];
        b[k] = 2 * deep - b[k];
        y += read(loud, t) * q * band * (k % 2 ? -1 : 1);
      }
      x = y;
    }
    // no hum below hearing
    last += 0.004 * (x - last);
    out[i] = (x - last) * read(v.loud ?? SWELL, t) * (1 - sl * (0.5 - 0.5 * Math.cos(shakePhase))) * Math.min(1, i / 90, (n - i) / 200);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] *= (v.peak ?? 1) / peak;
  return out;
}

/** All voices of one call together. Calls differ in how peaky they are; this evens out how loud they seem. */
export function together(voices: readonly Voice[], rate: number, r: Rng): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(Math.max(...voices.map((v) => (v.at ?? 0) + v.long)) * rate) + 1);
  for (const v of voices) speak(v, rate, r).forEach((x, i) => { out[i + Math.floor((v.at ?? 0) * rate)] += x; });
  const part = Math.floor(rate / 10);
  let peak = 1e-6, most = 1e-6;
  for (let i = 0; i < out.length; i += part) {
    let e = 0;
    for (let j = i; j < Math.min(out.length, i + part); j++) {
      e += out[j] * out[j];
      peak = Math.max(peak, Math.abs(out[j]));
    }
    most = Math.max(most, Math.sqrt(e / part));
  }
  const by = Math.min(0.24 / most, 1.28 / peak);
  return out.map((x) => x * by);
}
