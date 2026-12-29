import { CFG } from '../config';
import { FLIES_BY, within, type Species } from '../data/animals';
import { SHORE } from '../data/shores';
import type { Animal, Herd, Moment } from './animals';
import type { Balloon } from './flight';
import { formation } from './formation';
import type { Land } from './land';
import { cellsWithin, circleOf, clamp, mix, TAU, turn } from './math';
import type { Rng } from './random';
import type { Shores } from './shores';

/*
 * Birds go from one place to another through the air, most of them from water to water, cranes and storks over land: they rise one after the other, fly behind the first one, and glide
 * down there, each to a place of its own. By day they go about, for the night they return to where they were first met. One that
 * has lost the others, after a fright, flies back to them by itself. How often, how far and in which order is `flights` of each
 * species, src/data/animals.ts. How they flee is in animals.ts.
 */

interface Place { x: number; z: number }
/** The way of one bird through the air. */
export interface Air extends Place {
  /** Seconds until it takes off. */
  wait: number;
  /** Its height above the sea, that at which it wants to travel, and how fast it rises or sinks, metres per second. */
  y: number;
  high: number;
  climb: number;
  /** Whom it follows, how far behind, and how far to the side, metres. */
  ahead?: Animal;
  back: number;
  side: number;
}
export interface Flock extends Place { /** Where it was first met is its roost. Seconds until it flies on, and until those that were lost are looked for. */ due: number; look: number }

/** Places tried at a time (it asks again soon), and metres between the points looked at on the way. The land may rise this much on the way. */
const TRIES = 3, LOOK = 12, RISES = 60;
/** Farther than this from its roost a flock returns in the evening; farther than this from the others a bird flies to them, metres. */
const AWAY = 45, LOST = 40;
/** Rises and sinks this fast at most, metres per second; how steeply it glides down; how far above the land it stays before that. */
const CLIMB = 5, SINK = 5.5, GLIDE = 0.36, CLEAR = 9;
/** From so many metres on it goes to its own place, and then straight in. */
const OWN = 70, LANDS = 28;
/** It keeps this far from the balloon, metres, and is moved aside this fast at most. */
const ROOM = 24, ASIDE = 9;
/** No flock sets off in weather darker than this. */
const DARK = 0.6;

const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const heading = (a: Place, to: Place) => Math.atan2(a.z - to.z, to.x - a.x);
const between = ([least, most]: readonly [number, number], r: Rng) => mix(least, most, r());

export class Flights {
  constructor(
    private readonly land: Land,
    private readonly shores: Shores,
    private readonly r: Rng,
    /** Whether something is in the way of one that stands or swims there. */
    private readonly blocked: (x: number, z: number, s: Species) => boolean,
    /** Whether a landmark is there. */
    private readonly built: (x: number, z: number) => boolean,
    /** Whether herds with this animal live there. */
    private readonly lives: (x: number, z: number, id: string) => boolean | undefined,
    private readonly herds: ReadonlySet<Herd>,
  ) {}

  /** Decides whether the flock flies on. True while some are in the air or about to rise: then it does nothing else. */
  step(herd: Herd, b: Balloon, { hour, dark }: Moment, dt: number): boolean {
    const [lead] = herd.all, { flights } = lead.species;
    if (!flights) return false;
    const flock = herd.flock ??= { x: lead.x, z: lead.z, due: this.r() * flights.every[1], look: 2 };
    if (herd.all.some((a) => a.air)) return true;
    if (herd.all.some((a) => a.state === 'run')) return false;
    if ((flock.look -= dt) < 0) {
      flock.look = 2 + 2 * this.r();
      if (this.gather(herd)) return true;
    }
    if ((flock.due -= dt) > 0) return false;
    const day = within(FLIES_BY, hour), home = !day && apart(lead, flock) > AWAY;
    flock.due = 5 + 5 * this.r(); // asks again soon
    if (dark > DARK || (!day && !home)) return false;
    const to = home ? this.back(lead, flock, herd.all, b) : this.next(lead, herd, b);
    if (!to) return false;
    flock.due = between(flights.every, this.r);
    if (herd.roam) herd.roam.trip = undefined;
    const places = flights.form === 'wedge' ? formation(herd.all.length, this.r) : undefined;
    herd.all.forEach((a, i) => {
      const rank = Math.ceil(i / 2), left = i % 2 ? 1 : -1, { form, gap } = flights;
      const [back, side] = places ? [places[i][0] * gap, places[i][1] * gap * 0.8] : form === 'line' ? [i * gap, i * gap * 0.45] : [gap * (0.8 * i + this.r()), left * gap * (0.4 + 0.35 * rank + 0.5 * this.r())];
      a.air = { ...to.spots[i], wait: i ? 0.3 + 0.28 * i + 0.4 * this.r() : 0, y: 0, high: to.high + (i ? 2 * this.r() - 1 : 0), climb: 0, ahead: i ? lead : undefined, back, side };
    });
    return true;
  }

  /** Those that are far from the others, on the ground, fly to them. */
  private gather({ all, roam }: Herd): boolean {
    const [lead] = all;
    if (!roam || roam.trip) return false;
    for (const a of all) {
      if (a === lead || apart(a, lead) < LOST) continue;
      const spots = this.spots(lead, [a], all), high = spots && this.over(a, spots[0], 0.6);
      if (high) a.air = { ...spots[0], wait: 3 * this.r(), y: 0, high, climb: 0, back: 0, side: 0 };
    }
    return all.some((a) => a.air);
  }

  /** Another shore where such birds live and nobody is now, or else a pool in the same land. Some look for land or any bank instead, see `to` of their flights. */
  private next(lead: Animal, herd: Herd, b: Balloon) {
    const { species } = lead, { far, to: goal } = species.flights!, { r } = this, S = SHORE.cell;
    const places = goal === 'land' ? [] : cellsWithin(lead.x, lead.z, far[1], S).flatMap(([i, j]): Place[] => {
      // those far from the balloon have not been worked out yet
      if (Math.hypot((i + 0.5) * S - b.x, (j + 0.5) * S - b.z) > CFG.animals.appear) return [];
      const shore = this.shores.shoreIn(i, j);
      return shore && this.shores.suits(lead.id, shore) ? [species.swims ? shore.water : shore.bank] : [];
    }).filter((p) => apart(p, lead) > far[0] && apart(p, lead) < far[1]);
    const name = species.swims ? this.land.nameAt(lead.x, lead.z) : '';
    for (let t = 0; t < TRIES; t++) {
      let to = places.splice(Math.floor(r() * places.length), 1)[0];
      if (!to) {
        if (!species.swims && !goal) return null;
        const d = between(far, r), dir = r() * TAU;
        to = { x: lead.x + d * Math.cos(dir), z: lead.z + d * Math.sin(dir) };
        if (goal ? !this.good(to, lead, goal, herd.flock!) : this.land.footing(to.x, to.z) > -SHORE.deep || this.land.nameAt(to.x, to.z) !== name) continue;
      }
      if (this.used(to, herd)) continue;
      const way = this.back(lead, to, herd.all, b);
      if (way) return way;
    }
    return null;
  }

  private good({ x, z }: Place, { id }: Animal, goal: 'land' | 'bank', roost: Place): boolean {
    // those put where none live, by the debug panel, look for more such land
    if (goal === 'land') {
      const there = this.lives(x, z, id);
      return there || (there === false && this.lives(roost.x, roost.z, id) === false);
    }
    const { land } = this, h = land.footing(x, z);
    return h > 0 && h < 2 && circleOf(x, z, 8).some(([px, pz]) => land.footing(px, pz) < -0.2);
  }

  private used(p: Place, own: Herd): boolean {
    for (const h of this.herds) if (h !== own && (apart(h.all[0], p) < 45 || (h.all[0].air && apart(h.all[0].air, p) < 45))) return true;
    return false;
  }

  /** A place for each of them there and the height to fly at, if the way is free and the balloon would not scare them there. */
  private back(lead: Animal, to: Place, all: readonly Animal[], b: Balloon): { spots: Place[]; high: number } | null {
    const { shy, below } = lead.species.flies!;
    if (apart(b, to) < 1.4 * shy && b.y - this.land.surface(to.x, to.z) < 1.4 * below) return null;
    const spots = this.spots(to, all, []), high = spots && this.over(lead, to, this.r());
    return high ? { spots, high } : null;
  }

  private spots(to: Place, birds: readonly Animal[], others: readonly Animal[]): Place[] | null {
    const out: Place[] = [], first = this.r() * TAU, gap = 1.6 * birds[0].species.travels!.gap;
    let t = 0;
    for (const { species } of birds) for (;; t++) {
      if (t > 16 + 2 * birds.length) return null;
      const d = gap * Math.sqrt(t), p = { x: to.x + d * Math.cos(first + t * 2.4), z: to.z + d * Math.sin(first + t * 2.4) };
      if (this.blocked(p.x, p.z, species) || others.some((o) => apart(o, p) < 1.5)) continue;
      // no cliff between them and the water
      if (circleOf(p.x, p.z, 4).some(([x, z]) => Math.abs(this.land.surface(x, z) - this.land.surface(p.x, p.z)) > 3)) continue;
      out.push(p);
      t++;
      break;
    }
    return out;
  }

  /** How high above the sea it has to fly to get there, or null if mountains or landmarks are in the way. share: 0 low, 1 high. */
  private over(a: Animal, to: Place, share: number): number | null {
    const { land } = this, start = land.surface(a.x, a.z), n = Math.ceil(apart(a, to) / LOOK);
    let top = start;
    for (let i = 1; i <= n; i++) {
      const x = mix(a.x, to.x, i / n), z = mix(a.z, to.z, i / n);
      top = Math.max(top, land.surface(x, z));
      if (top > start + RISES || this.built(x, z)) return null;
    }
    const [least, most] = a.species.flights!.high;
    return top + mix(least, most, share);
  }

  /** Moves one that has somewhere to fly to. False while it still sits, or if the balloon has scared it off its way. */
  fly(a: Animal, herd: Herd, b: Balloon, dt: number): boolean {
    const { land } = this, { species } = a, { shy, below, beats = 20, speed: fast = species.run } = species.flies!, air = a.air!, toBalloon = apart(a, b), here = land.surface(a.x, a.z);
    const d = apart(a, air), landing = d < LANDS;
    // on the ground and low above it a balloon scares it as always
    if ((a.up === 0 || (d < OWN && a.up < 12)) && toBalloon < shy && b.y - here < below) {
      a.air = undefined;
      if (a.up > 0) Object.assign(a, { state: 'run', left: 5 + 2 * this.r(), turnTo: heading(b, a) });
      return false;
    }
    if (a.up === 0) {
      if ((air.wait -= dt) > 0) return false;
      Object.assign(a, { state: 'run', strayed: false, aside: 0, dir: turn(a.dir, heading(a, air), 0.5) });
      air.y = here;
    }
    let dir = heading(a, air), speed = fast * (air.ahead ? 1 : 0.93);
    const { ahead } = air;
    if (ahead?.air && ahead.up > 5 && d > OWN && apart(ahead, ahead.air) > LANDS) { // its place moves along with the first one
      const c = Math.cos(ahead.dir), s = -Math.sin(ahead.dir), x = ahead.x - air.back * c - air.side * s, z = ahead.z - air.back * s + air.side * c, along = (x - a.x) * c + (z - a.z) * s;
      dir = heading(a, { x: x + (20 + Math.max(0, -along)) * c, z: z + (20 + Math.max(0, -along)) * s });
      speed = ahead.speed + clamp(0.4 * along, -3, 4);
    }
    if (landing) speed = clamp(0.5 * d, 2.2, speed);
    a.speed += (speed - a.speed) * Math.min(1, dt * (landing ? 2.5 : 1.2));
    a.dir = turn(a.dir, dir, Math.min(1, dt * (landing ? 4 : 1.6)));
    if (landing) { // straight in, so that it cannot miss its place
      const k = Math.min(1, (a.speed * dt) / Math.max(d, 0.01));
      a.x += (air.x - a.x) * k;
      a.z += (air.z - a.z) * k;
    } else {
      a.x += Math.cos(a.dir) * a.speed * dt;
      a.z -= Math.sin(a.dir) * a.speed * dt;
      if (toBalloon < ROOM && air.y > b.y - 10 && air.y < b.y + 30) {
        const k = (ASIDE * dt * (1 - toBalloon / ROOM) * 2) / Math.max(toBalloon, 0.1);
        a.x += (a.x - b.x) * k;
        a.z += (a.z - b.z) * k;
      }
    }
    const now = land.surface(a.x, a.z), left = apart(a, air), sit = land.surface(air.x, air.z);
    let goal = Math.min(air.high, sit + GLIDE * left);
    if (left > OWN / 2) goal = Math.max(goal, now + CLEAR, land.surface(a.x + 25 * Math.cos(a.dir), a.z - 25 * Math.sin(a.dir)) + CLEAR);
    air.climb += (clamp((goal - air.y) * 1.2, -SINK, CLIMB) - air.climb) * Math.min(1, dt * 3);
    air.y = Math.max(air.y + air.climb * dt, now + Math.min(0.02 + 0.1 * left, 3, a.up + dt));
    a.up = air.y - now;
    // it beats its wings to climb and brake, and slower while it glides down
    a.stride += dt * beats * (air.climb < -1 && left > 12 ? 0.55 : 1);
    if (left > 0.3 || a.up > 0.35) return true;
    Object.assign(a, { x: air.x, z: air.z, up: 0, air: undefined, state: 'look', left: 3 + 3 * this.r(), speed: 0 });
    // the others gather around the first one that is down
    if (herd.roam && !ahead && a === herd.all[0]) Object.assign(herd.roam, { x: a.x, z: a.z, rest: between(species.travels!.stays, this.r) });
    return true;
  }
}
