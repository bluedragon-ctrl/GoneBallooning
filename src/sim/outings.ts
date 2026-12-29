import type { Species } from '../data/animals';
import type { Animal, Herd } from './animals';
import type { Land } from './land';
import { mix, TAU } from './math';
import type { Rng } from './random';

/*
 * What animals bound to a place do there by themselves, one at a time and never all at once. Those with a burrow stand guard at
 * it, vanish in it, and come up again there or from another one. Those that dive swim out, go under a few times and return.
 * How often, how long and how far is `outings` of each species, src/data/animals.ts. A balloon that comes too close ends all
 * of it, see animals.ts.
 */

interface Place { x: number; z: number }
/** One part of an outing: it goes to a place, on the ground or below it, and stays there for some seconds. */
export interface Leg extends Place { under: boolean; stay: number; guards?: boolean }

/** How fast it sinks and comes up again, as a share of all the way per second. */
const SINKS = 1.6, RISES = 1;
/** Seconds it looks about when it has come back. */
const LOOKS = [3, 7] as const;
/** Chances: that one with a burrow stands guard, if nobody does, and that it comes up from another burrow. That one that swims comes up between two dives. */
const GUARDS = 0.4, TUNNELS = 0.6, SURFACES = 0.65;
/** On land it goes at least this fast, metres per second; one with a burrow scurries. */
const LAND = 1, SCURRIES = 2.6;
/** Nobody uses a burrow while another one is this close to it or on its way there, metres. */
const TAKEN = 2;
/** Water has to be this deep to swim there, and to dive or come up, metres. The way is looked at every WAY metres. */
const SWIMS = 0.5, DIVES = 0.9, WAY = 1.5, TRIES = 8;

const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const between = ([least, most]: readonly [number, number], r: Rng) => mix(least, most, r());

export class Outings {
  constructor(private readonly land: Land, private readonly r: Rng, private readonly shut: (x: number, z: number, s: Species) => boolean, private readonly headFor: (a: Animal, dx: number, dz: number, speed: number, dt: number) => void) {}

  /** Goes on with its outing, or begins one when it is time. False while the animal may do as it likes. */
  step(a: Animal, herd: Herd, dt: number): boolean {
    const { outings } = a.species;
    if (!outings) return false;
    if (!a.outing) {
      a.due ??= this.r() * outings.every[1];
      if ((a.due -= dt) > 0) return false;
      a.due = between(outings.every, this.r);
      a.outing = this.plan(a, herd);
      if (!a.outing) return false;
    }
    this.go(a, a.outing, dt);
    return true;
  }

  /** After a fright: comes back to its place on the bank, if it has one. */
  comeBack(a: Animal): void {
    a.due = between(a.species.outings?.every ?? [30, 90], this.r);
    a.outing = a.hole && [{ ...a.hole, under: false, stay: 0 }, this.home(a)];
  }

  /** Sinks into the ground or the water, or comes up, and remembers where it broke the surface. */
  rise(a: Animal, under: boolean, dt: number): void {
    if (a.species.dives && a.up === (under ? 0 : -1)) Object.assign(a, { dived: 0, ring: { x: a.x, z: a.z } });
    a.up = under ? Math.max(-1, a.up - SINKS * dt) : Math.min(0, a.up + RISES * dt);
  }

  private go(a: Animal, legs: Leg[], dt: number): void {
    const [leg] = legs, { digs, walk, outings } = a.species, dx = leg.x - a.x, dz = leg.z - a.z, d = Math.hypot(dx, dz);
    if (a.up !== (leg.under ? -1 : 0)) this.rise(a, leg.under, dt);
    if (d > 0.3) {
      const swims = a.species.dives && this.land.footing(a.x, a.z) < -0.3;
      a.state = 'walk';
      this.headFor(a, dx, dz, digs ? SCURRIES : swims ? outings!.swims! : Math.max(LAND, walk), dt);
      a.stride += dt * (digs ? 11 : 6);
      return;
    }
    a.speed = 0;
    a.state = 'look';
    if (a.up !== (leg.under ? -1 : 0) || (leg.stay -= dt) > 0) return;
    legs.shift();
    if (legs.length) return;
    a.outing = undefined;
    a.left = 1 + 2 * this.r(); // then it feeds
  }

  private plan(a: Animal, herd: Herd): Leg[] | undefined {
    const others = herd.all.filter((o) => o !== a), away = others.filter((o) => o.up < 0 || o.state === 'run' || o.outing?.some((l) => l.under)).length;
    // some of them can always be seen
    const may = away < Math.max(1, Math.floor(herd.all.length / 2));
    return a.species.digs ? this.toBurrow(a, others, may) : may ? this.toWater(a) : undefined;
  }

  private home(a: Animal): Leg {
    return { x: a.homeX, z: a.homeZ, under: false, stay: between(LOOKS, this.r) };
  }

  private toBurrow(a: Animal, others: readonly Animal[], may: boolean): Leg[] | undefined {
    const { r } = this, { stays, guards } = a.species.outings!, hole = a.hole!, taken = (h: Place) => others.some((o) => apart(o, h) < TAKEN || o.outing?.some((l) => apart(l, h) < TAKEN));
    if (taken(hole)) return undefined; // the one that had it before is still in it
    if (r() < GUARDS && !others.some((o) => o.outing?.[0].guards)) return [{ ...hole, under: false, stay: between(guards!, r), guards: true }];
    if (!may) return undefined;
    const down = { ...hole, under: true, stay: between(stays, r) };
    const free = others.filter((o) => !o.outing && o.state !== 'run' && o.up === 0 && !taken(o.hole!));
    if (free.length && r() < TUNNELS) { // both change places, so each of them always has a burrow of its own
      const o = free[Math.floor(r() * free.length)];
      a.hole = o.hole;
      o.hole = hole;
    }
    return [{ ...hole, under: false, stay: 0 }, down, { ...a.hole!, under: true, stay: 0 }, { ...a.hole!, under: false, stay: between(LOOKS, r) }];
  }

  private toWater(a: Animal): Leg[] | undefined {
    const { r } = this, { stays, far, dives } = a.species.outings!, base = a.hole ?? { x: a.homeX, z: a.homeZ }, legs: Leg[] = a.hole ? [{ ...a.hole, under: false, stay: 0 }] : [];
    let at: Place = a.hole ?? a, up = !a.hole;
    for (let n = Math.round(between(dives!, r)); n > 0; n--) {
      const to = this.swim(at, base, far!, a.species);
      if (!to) break;
      if (up || r() > SURFACES) legs.push({ ...at, under: true, stay: 0 }, { ...to, under: true, stay: between(stays, r) }, { ...to, under: false, stay: 1 + 3 * r() });
      else legs.push({ ...to, under: false, stay: r() });
      up = true;
      at = to;
    }
    if (at === a || (at !== base && !this.clear(at, base, a.species))) return undefined;
    if (at === base) legs.push({ ...at, under: true, stay: between(stays, r) }, { ...at, under: false, stay: 1 });
    if (a.hole) legs.push({ ...a.hole, under: false, stay: 0 });
    return [...legs, this.home(a)];
  }

  /** Somewhere near its place with open water all the way. */
  private swim(from: Place, base: Place, far: number, s: Species): Place | null {
    for (let t = 0; t < TRIES; t++) {
      const dir = this.r() * TAU, d = mix(0.3, 1, this.r()) * far, to = { x: base.x + d * Math.cos(dir), z: base.z + d * Math.sin(dir) };
      if (apart(from, to) > 3 && this.land.footing(to.x, to.z) < -DIVES && this.clear(from, to, s)) return to;
    }
    return null;
  }

  private clear(from: Place, to: Place, s: Species): boolean {
    const n = Math.ceil(apart(from, to) / WAY);
    for (let i = 1; i < n; i++) {
      const x = mix(from.x, to.x, i / n), z = mix(from.z, to.z, i / n);
      if (this.land.footing(x, z) > -SWIMS || this.shut(x, z, s)) return false;
    }
    return true;
  }
}
