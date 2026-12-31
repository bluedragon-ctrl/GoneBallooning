import { SPECIES, within } from '../data/animals';
import { BURNER_NOISE } from '../data/balloon';
import { ALARM, BIRD_CALLS, CALLS, HERD_CALLS, PAUSE, YOUNG, type CallHabit, type CallId } from '../data/calls';
import type { Animal } from '../sim/animals';
import { mix } from '../sim/math';
import type { Rng } from '../sim/random';
import type { Simulation } from '../sim/simulation';

export interface Place { x: number; y: number; z: number }
/** A bird that is only drawn and could call now. `of` stays the same for as long as it is the same bird or party. */
export interface Bird extends Place { of: object; kind: keyof typeof BIRD_CALLS }
/** A call that begins now, and where it comes from while it lasts. */
export interface Called { call: CallId; from: () => Place; /** Times its usual pitch, for a bell that always sounds the same. Without it each call differs a little. */ pitch?: number }

const HABITS = new Map(Object.entries(HERD_CALLS).map(([id, habit]) => [SPECIES[id], habit]));
/** Not those that fly to another water by themselves. */
const flees = (a: Animal) => !!(a.species.flies ? a.up > 0 && !a.air : a.species.digs && a.state === 'run');
/** Seconds between two looks around. */
const LOOK = 0.25;

const between = ([least, most]: readonly [number, number], r: Rng) => mix(least, most, r());

/** Decides which of the animals around the ear call, now and then. Only animals that are really there. Changes nothing in the simulation. */
export class Callers {
  private t = 0;
  private looked = 0;
  private quietUntil = 0;
  private songOver = 0;
  /** When each herd or bird calls next. */
  private readonly due = new WeakMap<object, number>();
  /** The voice of each animal that has its own. */
  private readonly voices = new WeakMap<object, CallId>();
  /** Since when the ear is near those it stirs. */
  private readonly near = new WeakMap<object, number>();
  /** The blast of the burner that each has answered. */
  private readonly answered = new WeakMap<object, number>();
  private readonly alarmed = new WeakSet<object>();
  /** Herds in the air whose wings were heard. */
  private readonly burst = new WeakSet<object>();

  constructor(private readonly sim: Simulation, private readonly r: Rng = Math.random) {}

  update(dt: number, ear: Place, birds: () => readonly Bird[]): Called[] {
    this.t += dt;
    if (this.t - this.looked < LOOK) return [];
    this.looked = this.t;
    const out: Called[] = [], { sim, r } = this, far = (p: Place) => Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z);
    const place = (a: Animal): Place => ({ x: a.x, y: sim.land.surface(a.x, a.z) + a.up, z: a.z });
    for (const herds of [sim.wildlife.herds, sim.folk.herds()]) for (const herd of herds) {
      const flier = herd.all.find((a) => flees(a) && HABITS.get(a.species)?.bursts);
      if (!flier) this.burst.delete(herd);
      else if (!this.burst.has(herd)) {
        const call = HABITS.get(flier.species)!.bursts!;
        this.burst.add(herd);
        if (far(place(flier)) < CALLS[call].reach) out.push({ call, from: () => place(flier) });
      }
      for (const a of herd.all) if (a.up >= 0 && HABITS.get(a.species)?.apart) this.maybe(a, HABITS.get(a.species)!, far(place(a)), false, 1, () => place(a), out);
      const able = herd.all.filter((a) => a.up >= 0 && HABITS.has(a.species) && !HABITS.get(a.species)!.apart && (HABITS.get(a.species)!.warns || !flees(a)));
      if (!able.length) continue;
      const one = able[Math.floor(r() * able.length)], habit = HABITS.get(one.species)!, alarm = able.some(flees);
      if (Math.hypot(one.x - ear.x, one.z - ear.z) > 600) continue;
      if (alarm && !this.alarmed.has(herd)) this.due.set(herd, 0);
      if (alarm) this.alarmed.add(herd);
      else this.alarmed.delete(herd);
      this.maybe(herd, habit, far(place(one)), alarm, able.filter((a) => HABITS.get(a.species) === habit).length, () => place(one), out, one);
    }
    for (const b of [...birds()].sort((a, c) => far(a) - far(c))) {
      const { of, kind } = b;
      this.maybe(of, BIRD_CALLS[kind], far(b), false, 1, () => birds().find((o) => o.of === of) ?? b, out);
    }
    return out;
  }

  private maybe(who: object, habit: CallHabit, d: number, alarm: boolean, many: number, from: () => Place, out: Called[], one: { species?: Animal['species']; size?: number } & object = who): void {
    const { t, r, due } = this;
    // a herd that has just come near does not call at once
    if (!due.has(who)) due.set(who, t + (habit.song ? 0 : r() * habit.every[1] * 0.7));
    const { stirs, keen } = habit;
    if (stirs) {
      if (d > stirs.near) this.near.delete(who);
      else if (!this.near.has(who)) {
        this.near.set(who, t);
        due.set(who, Math.min(due.get(who)!, t + between(stirs.every, r)));
      }
      const { blastAt, time } = this.sim;
      if (time - blastAt < 2 && this.answered.get(who) !== blastAt && d < BURNER_NOISE.far) {
        this.answered.set(who, blastAt);
        if (this.near.has(who)) this.near.set(who, t);
        due.set(who, Math.min(due.get(who)!, t + between(BURNER_NOISE.delay, r)));
      }
    }
    if (t < due.get(who)! || (habit.song ? t < this.songOver : !alarm && t < this.quietUntil)) return;
    if (habit.hours && !alarm && !within(habit.hours, this.sim.hour)) return;
    const voice = habit.young && one.size! < YOUNG * one.species!.size ? habit.young : this.voices.get(one);
    const calls = (voice ? [[voice, 1] as const] : habit.calls as CallHabit['calls']).filter(([call, , least = 1]) => many >= least && d < CALLS[call].reach);
    if (!calls.length) return;
    let pick = r() * calls.reduce((sum, [, share]) => sum + share, 0);
    const [call] = calls.find(([, share]) => (pick -= share) < 0) ?? calls[0];
    out.push({ call, from });
    if (habit.own && !voice) this.voices.set(one, call);
    const stirred = stirs && t - (this.near.get(who) ?? -Infinity) < stirs.lasts;
    due.set(who, t + between(alarm ? ALARM : stirred ? stirs.every : habit.every, r) * (keen && !within(keen.hours, this.sim.hour) ? keen.else : 1));
    if (habit.song) this.songOver = t + habit.every[0];
    else this.quietUntil = t + between(PAUSE, r);
  }
}

/** How a call arrives over so many metres: its loudness, 0 to 1, and the highest tones that are left, Hz. */
export function overDistance(call: CallId, d: number): { loud: number; tone: number } {
  const { reach, loud } = CALLS[call], end = Math.max(0, 1 - (d / reach) ** 4);
  return { loud: (loud * end) / (1 + (d / (0.4 * reach)) ** 2), tone: 1500 + 14000 * Math.exp(-d / 90) };
}

/** -1 is left, 1 is right, for eyes that look along yaw as in CameraRig. What is above or below, or very close, is in the middle. */
export function sideOf(from: Place, ear: Place, yaw: number): number {
  const dx = from.x - ear.x, dz = from.z - ear.z;
  return (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(12, Math.hypot(dx, from.y - ear.y, dz));
}
