import { CFG } from '../config';
import { mix, smooth } from '../sim/math';
import { mulberry } from '../sim/random';
import type { Levels } from './levels';

const NOISE_SECONDS = 5;

/** A chorus of frogs, seconds, and how many. It runs on without a seam. */
const FROG_SECONDS = 13, FROGS = 15;
/** Each frog has its own voice and place, and calls in rows with pauses between them. A croak is a tone in quick pulses. */
export function frogChorus(rate: number): [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>] {
  const n = Math.floor(FROG_SECONDS * rate), left = new Float32Array(n), right = new Float32Array(n), r = mulberry(29);
  for (let k = 0; k < FROGS; k++) {
    const deep = k % 4 === 0, tone = deep ? 260 + 140 * r() : 650 + 750 * r(), pulses = deep ? 24 + 8 * r() : 32 + 22 * r(), long = deep ? 0.35 + 0.25 * r() : 0.14 + 0.16 * r();
    const every = long + 0.18 + 0.5 * r(), side = r(), loud = (0.25 + 0.75 * r() ** 2) * 0.5;
    for (let t = r() * 3; t < FROG_SECONDS; t += every * (4 + 5 * r())) for (let calls = 2 + Math.floor(5 * r()); calls > 0; calls--, t += every) {
      const from = Math.floor(t * rate), count = Math.floor(long * rate);
      for (let i = 0; i < count; i++) {
        const s = i / rate, at = i / count, beat = 0.5 - 0.5 * Math.cos(2 * Math.PI * pulses * s), wave = 2 * Math.PI * tone * (s + 0.08 * s * at);
        const v = loud * beat ** 2 * Math.sin(Math.PI * at) ** 0.6 * (Math.sin(wave) + 0.45 * Math.sin(2 * wave) + 0.2 * Math.sin(3 * wave)), j = (from + i) % n;
        left[j] += v * Math.sqrt(1 - side);
        right[j] += v * Math.sqrt(side);
      }
    }
  }
  return [left, right];
}

/** Drops on cloth, seconds, and how many fall in each. It runs on without a seam. */
const PATTER_SECONDS = 7, DROPS = 110;
/** Each drop is a short, dull tap: a low tone that dies at once, with a little noise. Most are soft, a few are heavy. */
export function patter(rate: number): [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>] {
  const n = Math.floor(PATTER_SECONDS * rate), left = new Float32Array(n), right = new Float32Array(n), r = mulberry(41);
  for (let k = 0; k < PATTER_SECONDS * DROPS; k++) {
    const from = Math.floor(r() * n), heavy = r() ** 5, turn = (2 * Math.PI * mix(1500, 380, heavy ** 0.5) * mix(0.75, 1.3, r())) / rate, dies = rate * mix(0.004, 0.014, heavy), side = r(), loud = mix(0.1, 0.75, heavy), count = Math.floor(4.5 * dies), less = Math.exp(-1 / dies), l = Math.sqrt(1 - side), q = Math.sqrt(side);
    for (let i = 0, now = loud; i < count; i++, now *= less) {
      const v = now * Math.min(1, i / (0.0008 * rate)) * (0.7 * Math.sin(turn * i) + 0.5 * (2 * r() - 1)), j = (from + i) % n;
      left[j] += v * l;
      right[j] += v * q;
    }
  }
  return [left, right];
}

/** How loud thunder is over its length, from 0 to about 1: rolls that overlap, each weaker than the one before. Close by it begins hard, far away it swells. */
export function thunderRolls(close: number, own: number, long: number): Float32Array<ArrayBuffer> {
  const r = mulberry(Math.floor(own * 1e6)), n = Math.ceil(long * 40), out = new Float32Array(n), rolls = 5 + Math.floor(4 * r());
  for (let k = 0; k < rolls; k++) {
    const from = k ? (k - 0.6 * r()) / rolls * 0.72 * long : 0, rise = k ? mix(0.25, 0.7, r()) : mix(1.1, 0.06, close), falls = mix(1.2, 2.6, r()), loud = k ? mix(0.35, 0.85, r()) * (1 - 0.65 * (k / rolls)) : mix(0.6, 1, close);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * long - from;
      if (t > 0) out[i] = Math.max(out[i], loud * smooth(0, rise, t) * Math.exp(-Math.max(0, t - rise) / falls));
    }
  }
  return out.map((v, i) => v * (1 - smooth(0.7, 1, i / (n - 1))) * (i ? 1 : 0));
}

/** Burner, vent, wind, waterfalls and the rush of rain, all made from the same loop of noise, frogs, and rain on the balloon. Works live and in an OfflineAudioContext. */
export class Voices {
  readonly out: GainNode;
  private readonly burner: GainNode;
  private readonly burnerTone: BiquadFilterNode;
  private readonly vent: GainNode;
  private readonly wind: GainNode;
  private readonly windTone: BiquadFilterNode;
  private readonly water: GainNode;
  private readonly waterTone: BiquadFilterNode;
  private readonly frogs: GainNode;
  private readonly rain: GainNode;
  private readonly patter: GainNode;

  private readonly noise: AudioBuffer;

  constructor(private readonly ctx: BaseAudioContext) {
    const S = CFG.sound, noise = this.noise = ctx.createBuffer(2, NOISE_SECONDS * ctx.sampleRate, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { // two different channels sound wide
      const data = noise.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const gain = (value: number) => new GainNode(ctx, { gain: value });
    /** Each voice reads the loop from another place, so they do not sound alike. */
    const source = (offset: number) => {
      const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
      s.start(0, offset);
      return s;
    };
    const filter = (type: BiquadFilterType, frequency: number, Q: number) => new BiquadFilterNode(ctx, { type, frequency, Q });
    this.out = gain(1);

    // burner: a deep rumble and a roar, both fluttering like a flame
    const flame = gain(1), fire = source(0);
    this.burner = gain(0);
    this.burnerTone = filter('lowpass', 350, 0.3);
    fire.connect(filter('lowpass', 90, 0.7)).connect(gain(S.rumble)).connect(flame);
    fire.connect(this.burnerTone).connect(filter('highpass', 120, 0.3)).connect(gain(S.roar)).connect(flame);
    source(1.7).connect(filter('lowpass', 11, 0.5)).connect(gain(S.flutter)).connect(flame.gain);
    flame.connect(this.burner).connect(this.out);

    // vent: hot air that slips out with a soft hiss
    this.vent = gain(0);
    source(2.3).connect(filter('highpass', 1500, 0.4)).connect(filter('lowpass', 4500, 0.3)).connect(gain(S.vent)).connect(this.vent).connect(this.out);

    // wind: a soft band of noise that gets higher as it blows harder
    this.wind = gain(0);
    this.windTone = filter('bandpass', 180, 0.8);
    source(3.1).connect(this.windTone).connect(filter('lowpass', 1600, 0.3)).connect(gain(S.wind)).connect(this.wind).connect(this.out);

    // waterfalls: an even rush, brighter the closer they are
    this.water = gain(0);
    this.waterTone = filter('lowpass', 450, 0.3);
    source(4.2).connect(this.waterTone).connect(filter('highpass', 160, 0.4)).connect(gain(S.water)).connect(this.water).connect(this.out);

    this.frogs = gain(0);
    const loop = (sides: readonly Float32Array<ArrayBuffer>[]) => {
      const buffer = ctx.createBuffer(2, sides[0].length, ctx.sampleRate), s = new AudioBufferSourceNode(ctx, { loop: true });
      sides.forEach((side, c) => buffer.copyToChannel(side, c));
      s.buffer = buffer;
      s.start();
      return s;
    };
    loop(frogChorus(ctx.sampleRate)).connect(filter('lowpass', 2600, 0.3)).connect(gain(S.frogs.loud)).connect(this.frogs).connect(this.out);

    // rain: an even, soft rush from all around, and drops on the cloth
    this.rain = gain(0);
    source(0.9).connect(filter('highpass', 700, 0.3)).connect(filter('lowpass', 4200, 0.3)).connect(gain(S.rain.rush)).connect(this.rain).connect(this.out);
    this.patter = gain(0);
    loop(patter(ctx.sampleRate)).connect(filter('lowpass', 2800, 0.3)).connect(gain(S.rain.patter)).connect(this.patter).connect(this.out);
  }

  /** The click of the camera: two short ticks, the second a little deeper. */
  shutter(at = this.ctx.currentTime): void {
    const { ctx, noise } = this;
    for (const [after, frequency, loud] of [[0, 2600, 1], [0.075, 1700, 0.7]]) {
      const start = at + after, tick = new AudioBufferSourceNode(ctx, { buffer: noise }), tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 1.2 }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(CFG.sound.shutter * loud, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.045);
      tick.connect(tone).connect(gain).connect(this.out);
      tick.start(start, 1 + after, 0.06);
    }
  }

  /** One thunder, approved by the user by ear. close = 0 to 1, side = -1 left to 1 right. The browser filters the noise, so it costs the page next to nothing. */
  thunder({ close, own, side, loud }: { close: number; own: number; side: number; loud: number }, at = this.ctx.currentTime): void {
    const { ctx, noise } = this, long = mix(9, 7, close), end = at + long, r = mulberry(Math.floor(own * 1e6) + 1);
    const out = new GainNode(ctx, { gain: loud }), pan = new StereoPannerNode(ctx, { pan: side * 0.6 });
    out.connect(pan).connect(this.out);
    const layer = (type: BiquadFilterType, from: number, to: number, gain: number) => {
      const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), tone = new BiquadFilterNode(ctx, { type, frequency: from, Q: 0.5 }), rolls = new GainNode(ctx, { gain: 0 });
      tone.frequency.setValueAtTime(from, at);
      tone.frequency.exponentialRampToValueAtTime(to, at + 0.6 * long);
      rolls.gain.setValueCurveAtTime(thunderRolls(close, own, long), at, long);
      s.connect(tone).connect(rolls).connect(new GainNode(ctx, { gain })).connect(out);
      s.start(at, r() * NOISE_SECONDS);
      s.stop(end);
      return s;
    };
    layer('lowpass', 95, 60, 3.2); // felt more than heard
    layer('lowpass', mix(170, 750, close), mix(90, 150, close), mix(0.9, 0.6, close)); // what small speakers can play
    if (close > 0.35) for (let i = 0, t = at; i < 4; i++, t += 0.05 + 0.13 * r()) { // the tearing at its beginning, softened by the air
      const s = new AudioBufferSourceNode(ctx, { buffer: noise }), tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: mix(700, 1500, r()), Q: 0.5 }), gain = new GainNode(ctx, { gain: 0 });
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.3 * (close - 0.35) * mix(0.5, 1, r()), t + 0.02);
      gain.gain.setTargetAtTime(0, t + 0.02, 0.09);
      s.connect(tone).connect(gain).connect(out);
      s.start(t, r() * 4, 0.7);
    }
  }

  /** Glides there, so nothing clicks. */
  set(l: Levels, at = this.ctx.currentTime): void {
    this.burner.gain.setTargetAtTime(l.burner, at, 0.07);
    this.burnerTone.frequency.setTargetAtTime(l.burnerTone, at, 0.1);
    this.vent.gain.setTargetAtTime(l.vent, at, 0.12);
    this.wind.gain.setTargetAtTime(l.wind, at, 0.4);
    this.windTone.frequency.setTargetAtTime(l.windTone, at, 0.4);
    this.water.gain.setTargetAtTime(l.water, at, 0.4);
    this.waterTone.frequency.setTargetAtTime(l.waterTone, at, 0.4);
    this.frogs.gain.setTargetAtTime(l.frogs, at, 0.8);
    this.rain.gain.setTargetAtTime(l.rain, at, 0.8);
    this.patter.gain.setTargetAtTime(l.patter, at, 0.4);
  }
}
