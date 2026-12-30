import { CFG } from '../config';
import type { CameraRig } from '../render/cameraRig';
import { MARSH } from '../data/biomes';
import { clamp } from '../sim/math';
import type { Simulation } from '../sim/simulation';
import { SteadyClock } from '../sim/time';
import type { Settings } from '../ui/settings';
import { Bells } from './bells';
import { CallPlayer } from './callPlayer';
import { Callers, type Bird } from './callers';
import { gustAt, levelsOf, thunderOf } from './levels';
import { Voices } from './voices';

/** The burner sits this far above the bottom of the basket. */
const BURNER = 3;
/** Waterfalls farther away than this are not heard. */
const HEARD = 600;

/** Plays what the simulation does. Reads it, never changes it. Without audio support the game just stays silent. */
export class Sound {
  private ctx: AudioContext | null = null;
  private voices: Voices | null = null;
  private calls: CallPlayer | null = null;
  private readonly callers: Callers;
  private readonly bells: Bells;
  private broken = false;
  private t = 0;
  /** How damp the last rain has left the land, 1 while it rains. Only for the frogs, so it need not be saved. */
  private damp = 0;
  private readonly clock = new SteadyClock();
  /** When the last lightning began whose thunder was played. */
  private struck = NaN;

  constructor(private readonly sim: Simulation, private readonly rig: CameraRig, private readonly settings: Readonly<Settings>, private readonly birds: () => readonly Bird[]) {
    this.callers = new Callers(sim);
    this.bells = new Bells(sim);
    // browsers only allow sound once the player has pressed something
    for (const n of ['keydown', 'pointerdown', 'pointerup']) addEventListener(n, () => this.wake(), true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend().catch(() => {}); // nothing is drawn or flown then either
      else if (this.ctx) this.wake();
    });
  }

  /** Call after the sound was turned on or off. */
  switched(): void {
    this.wake();
    this.voices?.out.gain.setTargetAtTime(this.volume, this.ctx!.currentTime, 0.05);
  }

  /** The click of the camera. */
  shutter(): void {
    if (this.voices && this.settings.sound && this.ctx?.state === 'running') this.voices.shutter();
  }

  update(dt: number): void {
    this.t += dt;
    const steady = this.clock.update(this.sim.time, dt);
    this.damp = this.sim.weather.wet > 0.4 ? 1 : this.damp * Math.exp(-dt / CFG.sound.frogs.damp);
    const { sim, rig, voices, ctx, settings } = this, { balloon: b } = sim, { eye } = rig, w = sim.windHere;
    if (!voices || !settings.sound || ctx?.state !== 'running') return;
    const l = levelsOf({
      power: b.power,
      venting: b.venting,
      away: Math.hypot(eye.x - b.x, eye.y - b.y - BURNER, eye.z - b.z),
      speed: Math.hypot(w.x, w.y, w.z),
      gust: gustAt(this.t),
      falls: this.falls(),
      frogs: this.frogs(),
      rain: sim.weather.wet > 0.04 ? { wet: sim.weather.wet, snow: sim.snow } : undefined,
    });
    // squared, because ears hear loudness that way
    l.burner *= settings.burner ** 2;
    l.vent *= settings.burner ** 2;
    l.wind *= settings.wind ** 2;
    l.water *= settings.wind ** 2;
    l.rain *= settings.wind ** 2;
    l.patter *= settings.wind ** 2;
    l.frogs *= settings.animals ** 2;
    voices.set(l);
    if (steady) this.thunder(voices);
    this.calls?.update([...this.callers.update(dt, eye, this.birds), ...this.bells.update(steady, eye)], eye, rig.yaw, settings.animals ** 2);
  }

  /** Each lightning has its thunder, also while the player has turned the flashes off. */
  private thunder(voices: Voices): void {
    const { sim, rig, settings } = this, s = sim.showers.strike(sim.spell, sim.weatherId === 'storm', sim.time);
    if (!s || s.at === this.struck || sim.time < s.at || sim.time > s.at + 1) return;
    this.struck = s.at;
    const { delay, close, loud } = thunderOf(s.away), side = Math.cos(s.angle) * Math.cos(rig.yaw) - Math.sin(s.angle) * Math.sin(rig.yaw);
    voices.thunder({ close, own: s.own, side, loud: loud * settings.wind ** 2 }, this.ctx!.currentTime + delay);
  }

  private falls() {
    const { x, y, z } = this.rig.eye, out = [];
    for (const c of this.sim.land.falls.within(x, z, HEARD)) for (const f of c.falls) out.push({ high: f.top - f.foot, away: Math.hypot(f.x - x, clamp(y, f.foot, f.top) - y, f.z - z) });
    return out;
  }

  /** The marsh is looked at below the ear and 60 m around it, so that it does not begin at a line. */
  private frogs() {
    const { eye } = this.rig, { land, weather, hour } = this.sim, above = eye.y - land.surface(eye.x, eye.z);
    if (above > CFG.sound.frogs.high) return undefined;
    let marsh = 0;
    for (let i = 0; i < 5; i++) marsh += land.at(eye.x + (i % 2 ? 60 * (2 - i) : 0), eye.z + (i && i % 2 === 0 ? 60 * (3 - i) : 0)).site[MARSH] / 5;
    return { marsh, above, hour, damp: this.damp, rain: weather.wet };
  }

  private get volume(): number {
    return this.settings.sound ? CFG.sound.volume : 0;
  }

  private wake(): void {
    if (this.broken || document.hidden || (!this.ctx && !this.settings.sound)) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.voices = new Voices(this.ctx);
        this.voices.out.gain.value = this.volume;
        this.voices.out.connect(this.ctx.destination);
        this.calls = new CallPlayer(this.ctx, this.voices.out);
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.broken = true;
      this.voices = null;
      this.calls = null;
    }
  }
}
