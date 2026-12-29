import { ON_THEIR_WAY, type Species } from '../data/animals';
import { BODIES, YOUNG } from '../data/photos';
import type { Animal, Herd } from './animals';
import type { Balloon } from './flight';
import type { Land } from './land';
import type { Landmarks } from './landmarks';
import { circleOf, clamp, mix, TAU } from './math';
import { fixedChance, type Rng } from './random';

/*
 * How herds go about: they stay at a place for a while, then the first animal leads them to another one in the same land. The
 * others follow, in a line or a loose group, the young behind a grown one, and whoever has strayed comes back. How often, how
 * far and how fast is `travels` of each species, src/data/animals.ts. The steps themselves are made in animals.ts.
 */

export interface Roam {
  /** Around here it stays, metres to each side. */
  x: number;
  z: number;
  reach: number;
  /** Seconds until it goes on. */
  rest: number;
  /** For each animal the one it follows, and its place in a loose group, counted from the first. */
  after: Map<Animal, { ahead: Animal; young: boolean; place: number }>;
  trip?: { x: number; z: number; dir: number; /** Seconds since it began, and after which it ends wherever they are. */ time: number; most: number; /** How far the last ones are behind. */ late: number };
}

interface Way { dir: number; speed: number }
/** What a place is like: herds only go where the same ones live, in the same zone of the mountains. */
type Home = (x: number, z: number) => { kinds: unknown; patch?: number } | null;

/** Places tried at a time, metres between the points looked at on the way there, and how much the land may rise or fall from one to the next. */
const TRIES = 6, LOOK = 6, STEEP = 5;
/** A herd stays this far from the balloon when it picks a place, and from the shore if it keeps to one, metres. */
const BALLOON = 30, SHORE = 18;
/** Who is behind hurries this much at most; the first one slows down to this share while others are more than LATE metres behind. */
const HURRY = 1.8, WAITS = 0.55, LATE = 12;
/** How far young animals stray, metres. */
const YOUNG_REACH = 5;

const between = ([least, most]: readonly [number, number], r: Rng) => mix(least, most, r());
const heading = (a: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(a.z - to.z, to.x - a.x);
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const length = (a: Animal) => BODIES[a.species.body][0] * a.size;

export class Travels {
  private readonly way: Way = { dir: 0, speed: 0 };
  private readonly push: [number, number] = [0, 0];

  constructor(private readonly land: Land, private readonly landmarks: Landmarks, private readonly r: Rng, private readonly home: Home, private readonly shut: (x: number, z: number, s: Species) => boolean) {}

  /** For a new herd: it stays where it is, or sets off at once. */
  settle(herd: Herd): Herd {
    const [lead] = herd.all, { travels } = lead.species;
    if (!travels) return herd;
    const grown = herd.all.filter((a, i) => !i || !YOUNG.includes(a.id)), after: Roam['after'] = new Map(), last = new Map(grown.map((a) => [a, a]));
    let n = 0;
    for (const a of herd.all) if (!grown.includes(a)) { // each behind its mother, or behind the one that already follows her
      const mother = grown[n++ % grown.length];
      after.set(a, { ahead: last.get(mother)!, young: true, place: 0 });
      last.set(mother, a);
    }
    grown.forEach((a, i) => { if (i) after.set(a, { ahead: last.get(grown[i - 1])!, young: false, place: i }); });
    herd.roam = { x: lead.x, z: lead.z, reach: 5 + travels.gap * Math.sqrt(herd.all.length), rest: this.r() < ON_THEIR_WAY ? 0 : this.r() * travels.stays[1], after };
    return herd;
  }

  /** Decides for the whole herd whether it stays or goes. */
  step({ roam, all: [lead] }: Herd, b: Balloon, dt: number): void {
    if (!roam) return;
    const { trip } = roam, travels = lead.species.travels!;
    if (lead.state === 'run') { // scared or galloping: they gather where the first one stops
      Object.assign(roam, { x: lead.x, z: lead.z, trip: undefined, rest: Math.max(roam.rest, 10) });
    } else if (trip) {
      trip.time += dt;
      trip.late *= 1 - Math.min(1, dt); // forgets, unless guide() finds one that is still behind
      if (apart(lead, trip) < 3 || trip.time > trip.most) Object.assign(roam, { x: lead.x, z: lead.z, trip: undefined, rest: between(travels.stays, this.r) });
    } else if ((roam.rest -= dt) < 0) {
      roam.trip = this.plan(lead, b);
      if (!roam.trip) roam.rest = 4 + 4 * this.r();
    }
  }

  /** Where to go next: a place like this one, with a way there on which nothing but trees and rocks is in the way. */
  private plan(a: Animal, b: Balloon): Roam['trip'] {
    const { species } = a, { far, pace = 1, shore, dashes: [go, sit] = [1, 0] } = species.travels!, here = shore ? null : this.home(a.x, a.z);
    for (let t = 0; t < TRIES; t++) {
      const d = between(far, this.r) * (1 - 0.12 * t), dir = this.r() * TAU, x = a.x + d * Math.cos(dir), z = a.z - d * Math.sin(dir);
      if (apart(b, { x, z }) < BALLOON) continue;
      if (shore) {
        if (!circleOf(x, z, SHORE).some(([px, pz]) => (species.swims ? this.land.footing(px, pz) > species.lowest : this.land.footing(px, pz) < 0))) continue;
      } else {
        const there = this.home(x, z);
        if (!there || (here && (there.kinds !== here.kinds || there.patch !== here.patch))) continue;
      }
      if (this.landmarks.covers(x, z, undefined, 6) || !this.open(a, dir, d)) continue;
      return { x, z, dir, time: 0, late: 0, most: 15 + (1.7 * d * (go + sit)) / (go * pace * species.walk) };
    }
    return undefined;
  }

  private open(a: Animal, dir: number, d: number): boolean {
    let last = this.land.ground(a.x, a.z);
    for (let s = LOOK; s < d + LOOK; s += LOOK) {
      const x = a.x + Math.min(s, d) * Math.cos(dir), z = a.z - Math.min(s, d) * Math.sin(dir), h = this.land.ground(x, z);
      if ((!a.species.swims && Math.abs(h - last) > STEEP) || this.shut(x, z, a.species)) return false;
      last = h;
    }
    return true;
  }

  /** Which way and how fast this animal has to go, or null while it may do as it likes. The same object each time. */
  guide(a: Animal, herd: Herd): Way | null {
    const roam = herd.roam!, [lead] = herd.all, { trip } = roam, { way } = this, { pace = 1, file, gap, dashes } = lead.species.travels!, to = roam.after.get(a);
    const speed = lead.species.walk * pace;
    if (!trip) {
      const base = to?.young ? to.ahead : roam, reach = to?.young ? YOUNG_REACH : roam.reach, d = apart(a, base);
      if (d > 1.3 * reach) a.strayed = true;
      else if (d < reach * (0.35 + 0.5 * fixedChance(a.homeX, 3))) a.strayed = false;
      if (!a.strayed) return null;
      way.dir = heading(a, base);
      way.speed = speed * (d > 2 * reach ? HURRY : 1);
      return way;
    }
    a.strayed = false;
    if (a === lead || !to) {
      way.dir = heading(a, trip);
      way.speed = speed * (trip.late > LATE ? WAITS : 1);
    } else {
      const ahead = to.ahead.state === 'run' ? lead : to.ahead;
      let behind: number;
      if (file || to.young) {
        behind = apart(a, ahead) - (to.young ? Math.min(gap, 0.75 * (length(a) + length(ahead))) : gap);
        way.dir = heading(a, ahead);
      } else { // its place in the group moves along with the first one
        const c = Math.cos(trip.dir), s = -Math.sin(trip.dir), wide = gap * Math.sqrt(to.place), turn = to.place * 2.4, back = wide * (1 + Math.cos(turn)), side = wide * Math.sin(turn);
        const x = lead.x - back * c - side * s, z = lead.z - back * s + side * c, off = Math.hypot(x - a.x, z - a.z);
        behind = off > 12 ? off : (x - a.x) * c + (z - a.z) * s;
        way.dir = off > 12 ? heading(a, { x, z }) : heading(a, { x: x + 7 * c, z: z + 7 * s });
      }
      trip.late = Math.max(trip.late, behind);
      way.speed = speed * clamp(1 + 0.25 * behind, 0, HURRY);
    }
    if (dashes && (trip.time + 9 * fixedChance(a.homeX, 4)) % (dashes[0] + dashes[1]) > dashes[0]) way.speed = 0;
    return way;
  }

  /** Which way it gallops: with the first one, and closer to it if it is far off. */
  along(a: Animal, { all: [lead] }: Herd): number {
    return a === lead || lead.state !== 'run' ? a.turnTo : apart(a, lead) > 14 ? heading(a, lead) : lead.turnTo;
  }

  /** Where one that wanders while it grazes should turn, once it has come some way from the others. */
  back(a: Animal, { roam }: Herd): number | undefined {
    const to = roam!.after.get(a), base = to?.young ? to.ahead : roam!;
    return apart(a, base) > 0.6 * (to?.young ? YOUNG_REACH : roam!.reach) ? heading(a, base) + (this.r() - 0.5) * 1.6 : undefined;
  }

  /** Animals that walk keep out of each other: how fast it is pushed along x and z. The same array each time. */
  apart(a: Animal, { all }: Herd): readonly [number, number] {
    const { push } = this;
    push[0] = push[1] = 0;
    for (const o of all) {
      if (o === a) continue;
      const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz), room = 0.4 * (length(a) + length(o));
      if (d >= room || d < 0.01) continue;
      const k = (0.9 * (1 - d / room)) / d;
      push[0] += dx * k;
      push[1] += dz * k;
    }
    return push;
  }
}
