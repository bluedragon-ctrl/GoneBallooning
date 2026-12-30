import { CFG } from '../config';
import type { CallId } from '../data/calls';
import { overDistance, sideOf, type Called, type Place } from './callers';

interface Playing { called: Called; source: AudioBufferSourceNode; loud: GainNode; air: BiquadFilterNode; side: StereoPannerNode; echo: GainNode }

/** Calls that are made are kept: so many of each kind, each a little different. */
const KINDS = 3;

/** Plays animal calls and bells from where they are. A worker makes the sounds; without one they stay silent. */
export class CallPlayer {
  private worker: Worker | null = null;
  /** null while the worker is making it. */
  private readonly made = new Map<string, AudioBuffer | null>();
  private waiting: (Called & { key: string; since: number })[] = [];
  private readonly playing = new Set<Playing>();
  private readonly out: GainNode;
  private readonly hall: ConvolverNode;

  constructor(private readonly ctx: BaseAudioContext, to: AudioNode) {
    this.out = new GainNode(ctx, { gain: 0 });
    this.out.connect(to);
    // a soft echo from the land
    const echo = ctx.createBuffer(2, Math.floor(1.6 * ctx.sampleRate), ctx.sampleRate);
    for (let c = 0; c < 2; c++) echo.getChannelData(c).forEach((_, i, d) => { d[i] = (Math.random() * 2 - 1) * Math.exp((-4.5 * i) / d.length); });
    this.hall = new ConvolverNode(ctx, { buffer: echo });
    this.hall.connect(this.out);
    try {
      this.worker = new Worker(new URL('./callWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<{ call: CallId; turn: number; sound: Float32Array<ArrayBuffer> }>) => {
        const buffer = ctx.createBuffer(1, data.sound.length, ctx.sampleRate);
        buffer.copyToChannel(data.sound, 0);
        this.made.set(data.call + data.turn, buffer);
      };
      this.worker.onerror = () => { this.worker = null; };
    } catch { /* silent animals */ }
  }

  update(called: readonly Called[], ear: Place, yaw: number, loudness: number): void {
    const { ctx, made } = this, now = ctx.currentTime;
    this.out.gain.setTargetAtTime(CFG.sound.calls * loudness, now, 0.1);
    for (const c of called) {
      const turn = c.pitch ? 0 : Math.floor(Math.random() * KINDS), key = c.call + turn;
      if (!made.has(key) && this.worker) {
        made.set(key, null);
        this.worker.postMessage({ call: c.call, turn, rate: ctx.sampleRate });
      }
      if (made.has(key)) this.waiting.push({ ...c, key, since: now });
    }
    this.waiting = this.waiting.filter((c) => {
      const sound = made.get(c.key);
      if (sound) this.play(c, sound, ear, yaw);
      return !sound && now - c.since < 3;
    });
    for (const p of this.playing) this.place(p, ear, yaw, 0.08);
  }

  private play(called: Called, buffer: AudioBuffer, ear: Place, yaw: number): void {
    const { ctx } = this, source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: called.pitch ?? 0.96 + 0.08 * Math.random() });
    const p: Playing = { called, source, loud: new GainNode(ctx), air: new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.3 }), side: new StereoPannerNode(ctx), echo: new GainNode(ctx) };
    source.connect(p.air).connect(p.loud).connect(p.side).connect(this.out);
    p.loud.connect(p.echo).connect(this.hall);
    this.place(p, ear, yaw, 0);
    this.playing.add(p);
    source.onended = () => {
      this.playing.delete(p);
      p.loud.disconnect();
      p.side.disconnect();
      p.echo.disconnect();
    };
    source.start();
  }

  /** Follows the animal and the turning head. */
  private place({ called, loud, air, side, echo }: Playing, ear: Place, yaw: number, soft: number): void {
    const from = called.from(), d = Math.hypot(from.x - ear.x, from.y - ear.y, from.z - ear.z), { loud: l, tone } = overDistance(called.call, d);
    const to = (p: AudioParam, v: number) => { if (soft) p.setTargetAtTime(v, this.ctx.currentTime, soft); else p.value = v; };
    to(loud.gain, l);
    to(air.frequency, tone);
    to(side.pan, 0.8 * sideOf(from, ear, yaw));
    to(echo.gain, 0.05 + 0.2 * Math.min(1, d / 200));
  }
}
