import { CFG } from '../config';
import type { Levels } from './levels';

const NOISE_SECONDS = 5;

/** Burner, vent, wind and waterfalls, all made from the same loop of noise. Works live and in an OfflineAudioContext. */
export class Voices {
  readonly out: GainNode;
  private readonly burner: GainNode;
  private readonly burnerTone: BiquadFilterNode;
  private readonly vent: GainNode;
  private readonly wind: GainNode;
  private readonly windTone: BiquadFilterNode;
  private readonly water: GainNode;
  private readonly waterTone: BiquadFilterNode;

  constructor(private readonly ctx: BaseAudioContext) {
    const S = CFG.sound, noise = ctx.createBuffer(2, NOISE_SECONDS * ctx.sampleRate, ctx.sampleRate);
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
  }
}
