import { CFG } from '../config';
import { BURNER_NOISE } from '../data/balloon';
import { landmarkKind } from '../data/landmarks';
import { PLANTS, type PlantKind } from '../data/plants';
import { JAYS, OWLS, RAVENS, SKYLARKS, STARLINGS, STORKS, TREETOPS, type TreeBirds } from '../data/smallLife';
import type { Animal } from './animals';
import { hears, noticing } from './burnerNoise';
import { dayLife, daylightAt, dryness, nightLife } from './daylight';
import { within } from '../data/animals';
import type { FlowerField } from './flowers';
import { toWorld, type Landmark } from './landmarks';
import { cellsWithin, fade, mix, nearest, smooth, TAU } from './math';
import { fixedChance, type Rng } from './random';
import { aside, type Point } from './sight';
import type { Simulation } from './simulation';

/*
 * The small birds that do not show the wind: storks at their nests, ravens at old walls, skylarks over the flower fields, jays
 * and owls in the treetops and starlings over the heath. Here is where they are, so that the drawing (src/render/birdView.ts,
 * woodBirds.ts, starlings.ts) and photos see the same. They never touch the balloon and are never saved.
 */

/** A bird at a place. size = times the model, down to 0 where it comes or goes. */
export interface Perch extends Point { size: number }
/** One that circles: a = how far round, radians. */
export interface Circler extends Perch { a: number }

/** A point on a circle around (cx, cz), kept clear of the balloon. height gives its height above a place. */
function circling(cx: number, cz: number, r: number, a: number, height: (x: number, z: number) => number, balloon: Point): Point & { a: number } {
  const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = height(x, z), [px, pz] = aside(x, y, z, balloon);
  return { x: px, y, z: pz, a };
}

/** Landmarks with storks, the nearest ones. */
export const storkNests = ({ landmarks }: Simulation, at: Point, reach: number): Landmark[] =>
  nearest(landmarks.around(at.x, at.z, reach).filter((l) => landmarkKind(l.kind).nest), at, STORKS.nests);

/** The one on the nest and the one that glides above it, as large as they show from the balloon. */
export function storks(sim: Simulation, l: Landmark, reach: number, out: number): { sits: Perch; glides: Circler } {
  const b = sim.balloon, size = STORKS.size * fade(Math.hypot(l.x - b.x, l.z - b.z), reach, 0.85);
  const r = 46 + 10 * Math.sin(sim.time * 0.05 + l.z), a = (sim.time * 8) / 46 + l.x;
  const glides = circling(l.x, l.z, r, a, (x, z) => Math.max(l.y + 24 + 9 * Math.sin(sim.time * 0.07 + l.x), sim.land.surface(x, z) + 14), b);
  return { sits: { x: l.x, y: l.y + landmarkKind(l.kind).nest!, z: l.z, size }, glides: { ...glides, size: size * out } };
}

/** One sits on top, the other circles and now and then tumbles in the air (tumble: 0 to 1). */
export function ravens(sim: Simulation, l: Landmark, reach: number, out: number): { sits: Perch; flies: Circler & { tumble: number } } {
  const b = sim.balloon, [px, py, pz] = landmarkKind(l.kind).ravens!, [x0, z0] = toWorld(l, px, pz), top = l.y + py;
  const size = RAVENS.size * out * fade(Math.hypot(l.x - b.x, l.z - b.z), reach);
  const r = 24 + 8 * Math.sin(sim.time * 0.06 + l.z), a = (sim.time * 9) / 24 + l.x, tumble = smooth(0.96, 1, Math.sin(sim.time * 0.33 + l.x));
  const flies = circling(x0, z0, r, a, (x, z) => Math.max(top + 7 + 5 * Math.sin(sim.time * 0.11 + l.x), sim.land.surface(x, z) + 26) - 3 * tumble, b);
  return { sits: { x: x0, y: top, z: z0, size }, flies: { ...flies, size, tumble } };
}

/** Flower fields with skylarks, the nearest ones. */
export const skylarkFields = ({ land }: Simulation, at: Point): FlowerField[] =>
  nearest(land.flowers.around(at.x, at.z).filter((q) => Math.hypot(q.x - at.x, q.z - at.z) < SKYLARKS.far + q.r), at, SKYLARKS.fields);

/** The i-th lark of a field, or null while it is on the ground. t = seconds since it rose. calm: without its bobbing. */
export function skylark(sim: Simulation, q: FlowerField, i: number, out: number, calm: boolean): (Perch & { t: number; sings: boolean }) | null {
  const { every, up: UP, down: DOWN, landed, high, far } = SKYLARKS, b = sim.balloon;
  const id = Math.round(q.x) * 7 + i, now = sim.time / every + fixedChance(id, 1), turn = Math.floor(now), t = (now - turn) * every;
  if (t > landed) return null;
  const c = (k: number) => fixedChance(id + turn * 31, k), a = c(2) * TAU, r = q.r * 0.6 * Math.sqrt(c(3)), top = mix(high[0], high[1], c(4));
  let x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r;
  const ground = sim.land.surface(x, z), up = smooth(0, UP, t) * (1 - smooth(DOWN, landed, t)), sings = t > UP && t < DOWN;
  const y = ground + 0.5 + top * up + (sings && !calm ? 0.8 * Math.sin(sim.time * 0.9 + i) : 0);
  // climbs in a spiral
  x += Math.cos(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
  z += Math.sin(t * 0.8) * 6 * up * (1 - 0.6 * smooth(UP, UP + 8, t));
  [x, z] = aside(x, y, z, b);
  const size = SKYLARKS.size * out * smooth(0, 1.5, t) * (1 - smooth(landed - 1, landed, t)) * fade(Math.hypot(x - b.x, z - b.z), far);
  return { x, y, z, size, t, sings };
}

/** A jay or owl on its way from one treetop to another, or sitting. t = seconds since it left; below 0 it still waits. */
export interface TreeBird { from: Point; to: Point; t: number; lasts: number; dir: number; own: number }
export interface Party { birds: TreeBird[]; left: number }

const TREES: ReadonlySet<PlantKind> = new Set(TREETOPS.trees);
/** Seconds and metres from one search for treetops to the next. */
const LOOK = 1, MOVED = 40;

/** Where a tree bird is and how large it shows. k = how much of its flight is done; in flight between 0 and 1. */
export function treeBird(bird: TreeBird, habit: TreeBirds, balloon: Point, out: number): Perch & { k: number; dir: number } {
  const { from, to, own } = bird, k = Math.min(1, Math.max(0, bird.t / bird.lasts)), size = habit.size * out * fade(Math.hypot(to.x - balloon.x, to.z - balloon.z), TREETOPS.gone);
  if (k <= 0 || k >= 1) {
    const at = k ? to : from;
    return { x: at.x, y: at.y + habit.feet * size, z: at.z, size, k, dir: bird.dir };
  }
  const e = k * k * (3 - 2 * k), y = mix(from.y, to.y, e) + habit.feet + habit.arc * Math.sin(k * Math.PI), sideways = Math.sin(k * Math.PI) * 5 * Math.sin(own);
  const dir = Math.atan2(from.z - to.z, to.x - from.x), [x, z] = aside(mix(from.x, to.x, e) + Math.sin(dir) * sideways, y, mix(from.z, to.z, e) + Math.cos(dir) * sideways, balloon);
  return { x, y, z, size, k, dir };
}

/** Jays by day and owls by night in the treetops of the Wild wood. */
export class TreeBirdLife {
  readonly jays: Party[] = [];
  readonly owls: Party[] = [];
  private wait = 0;
  private x = NaN;
  private z = NaN;
  /** Living trees that were seen asleep. */
  private readonly asleep = new WeakSet<Animal>();

  constructor(private readonly sim: Simulation, private readonly r: Rng) {}

  step(dt: number): void {
    const { sim } = this, b = sim.balloon, light = daylightAt(sim.hour), day = dayLife(light, sim.weather.wet), night = nightLife(light);
    if ((this.wait -= CFG.step) < 0 || !(Math.hypot(b.x - this.x, b.z - this.z) < MOVED)) {
      this.wait = LOOK;
      this.x = b.x;
      this.z = b.z;
      this.settle(this.jays, JAYS, day > 0.05);
      this.settle(this.owls, OWLS, night > 0.05);
    }
    if (day > 0.01) {
      this.wake();
      this.move(this.jays, JAYS, dt);
    }
    if (night > 0.01) this.move(this.owls, OWLS, dt);
  }

  /** The burner roars: birds in trees close by move on, one party after the other. */
  hear(): void {
    for (const p of [...this.jays, ...this.owls]) {
      const { to } = p.birds[0];
      if (hears(this.sim.balloon, to.x, to.y, to.z, BURNER_NOISE.trees)) p.left = Math.min(p.left, noticing(this.r));
    }
  }

  /** Forgets parties left behind and finds treetops for new ones. */
  private settle(all: Party[], habit: TreeBirds, out: boolean): void {
    const b = this.sim.balloon;
    for (let i = all.length - 1; i >= 0; i--) if (!out || Math.hypot(all[i].birds[0].to.x - b.x, all[i].birds[0].to.z - b.z) > TREETOPS.gone) all.splice(i, 1);
    if (!out || all.length >= habit.parties) return;
    const tops = this.treetops(b.x, b.z, TREETOPS.far).filter((q) => Math.hypot(q.x - b.x, q.z - b.z) > 60);
    while (tops.length > 20 && all.length < habit.parties) {
      const first = tops[Math.floor(this.r() * tops.length)], n = Math.round(mix(habit.birds[0], habit.birds[1], this.r()));
      const birds = nearest(tops, first, n).map((to): TreeBird => ({ from: to, to, t: Infinity, lasts: 1, dir: this.r() * TAU, own: this.r() * 9 }));
      all.push({ birds, left: mix(habit.stay[0], habit.stay[1], this.r()) });
    }
  }

  /** As a living tree wakes, the birds in its crown fly up and away. */
  private wake(): void {
    for (const { all: [a] } of this.sim.wildlife.herds) {
      if (a?.species.body !== 'tree') continue;
      if (a.state === 'graze') { this.asleep.add(a); continue; }
      if (!this.asleep.delete(a)) continue;
      const y = this.sim.land.ground(a.x, a.z), crown = (i: number): Point => ({ x: a.x + 3.5 * Math.cos(i * 2.4), y: y + 17 + (i % 3), z: a.z + 3.5 * Math.sin(i * 2.4) });
      const p: Party = { left: 0, birds: Array.from({ length: 9 }, (_, i) => ({ from: crown(i), to: crown(i), t: Infinity, lasts: 1, dir: 0, own: i })) };
      this.leave(p, JAYS);
      if (p.birds[0].t < 1) this.jays.push(p);
    }
  }

  private treetops(x: number, z: number, reach: number): Point[] {
    return cellsWithin(x, z, reach, CFG.world.chunk).flatMap(([i, j]) => this.sim.plants.solidsOf(i, j))
      .filter((q) => TREES.has(q.kind) && Math.hypot(q.x - x, q.z - z) < reach).map((q) => ({ x: q.x, y: q.y + PLANTS[q.kind].shape!.top * q.size - 0.4, z: q.z }));
  }

  /** Off to other treetops, away from the balloon. */
  private leave(p: Party, habit: TreeBirds): void {
    const b = this.sim.balloon, { to } = p.birds[0], dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz) || 1, far = mix(55, 95, this.r()), turn = (this.r() - 0.5) * 1.6;
    const ax = (dx * Math.cos(turn) - dz * Math.sin(turn)) / d, az = (dx * Math.sin(turn) + dz * Math.cos(turn)) / d;
    const tops = nearest(this.treetops(to.x + ax * far, to.z + az * far, 45), { x: to.x + ax * far, z: to.z + az * far }, p.birds.length);
    p.left = tops.length ? mix(habit.stay[0], habit.stay[1], this.r()) : 5;
    if (tops.length < p.birds.length) return;
    p.birds.forEach((bird, i) => {
      bird.from = bird.to;
      bird.to = tops[i];
      bird.t = -this.r() * (p.birds.length > 1 ? 0.9 : 0);
      bird.lasts = Math.max(2, Math.hypot(bird.to.x - bird.from.x, bird.to.z - bird.from.z) / habit.speed);
    });
  }

  private move(all: readonly Party[], habit: TreeBirds, dt: number): void {
    const b = this.sim.balloon;
    for (const p of all) {
      const { to } = p.birds[0], rests = p.birds.every((bird) => bird.t > bird.lasts);
      if (rests && ((p.left -= dt) < 0 || (Math.hypot(to.x - b.x, to.z - b.z) < habit.shy && b.y < to.y + 45))) this.leave(p, habit);
      for (const bird of p.birds) {
        bird.t += dt;
        if (bird.t > 0 && bird.t < bird.lasts) bird.dir = Math.atan2(bird.from.z - bird.to.z, bird.to.x - bird.from.x);
      }
    }
  }
}

/** Hundreds of starlings over the heath at dusk, as one cloud that swells and thins and drifts on the wind. */
export class StarlingCloud {
  /** Its middle; x is Infinity while there is none. */
  x = Infinity;
  y = 0;
  z = 0;
  /** 0 to 1: how much of it there is. */
  seen = 0;
  private wait = 0;
  /** Place of each bird in the cloud: along it, and away from its middle line. */
  private readonly own = new Float32Array(STARLINGS.birds * 4);
  private readonly wind = { x: 0, y: 0, z: 0 };

  constructor(private readonly sim: Simulation, private readonly r: Rng) {
    const bell = () => (r() + r() + r() - 1.5) / 1.5;
    for (let i = 0; i < STARLINGS.birds; i++) this.own.set([r(), bell(), bell(), bell()], i * 4);
  }

  step(dt: number): void {
    const { sim, wind } = this, { land, weather } = sim, b = sim.balloon, { far, high, drift, hours } = STARLINGS, about = within(hours, sim.hour) && dryness(weather.wet) > 0;
    if (!about && this.seen < 0.01) {
      this.x = Infinity;
      return;
    }
    if (!(Math.hypot(this.x - b.x, this.z - b.z) < far)) this.arrive();
    if (this.x === Infinity) return;
    sim.windAt(this.x, this.z, this.y, wind);
    this.x += wind.x * drift * dt;
    this.z += wind.z * drift * dt;
    this.y = mix(land.surface(this.x, this.z) + high, this.y, Math.exp(-dt * 0.25));
    const stays = about && land.nameAt(this.x, this.z) !== 'Mountains' && Math.hypot(this.x - b.x, this.z - b.z) < 0.9 * far;
    this.seen += ((stays ? 1 : 0) - this.seen) * (1 - Math.exp(-dt * 0.4));
  }

  /** Looks for heath somewhere around the balloon, not too close. */
  private arrive(): void {
    this.x = Infinity;
    this.seen = 0;
    if ((this.wait -= CFG.step) > 0) return;
    this.wait = 1;
    const { sim, r } = this, b = sim.balloon, a = r() * TAU, d = mix(160, 420, r()), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
    if (sim.land.nameAt(x, z) !== STARLINGS.home) return;
    this.x = x;
    this.z = z;
    this.y = sim.land.surface(x, z) + STARLINGS.high;
  }

  /** How many are drawn. calm: fewer. */
  count(calm: boolean): number {
    return this.x === Infinity || this.size < 0.02 ? 0 : calm ? STARLINGS.few : STARLINGS.birds;
  }

  /** Times the model, of every bird. */
  get size(): number {
    const b = this.sim.balloon, { far } = STARLINGS;
    return 0.85 * this.seen * (1 - smooth(0.75 * far, 0.9 * far, Math.hypot(this.x - b.x, this.z - b.z)));
  }

  /** Where the i-th bird is now. */
  bird(i: number, out: Point): Point {
    const { own } = this, t = this.sim.time, turn = t * 0.12, c = Math.cos(turn), s = Math.sin(turn);
    const fat = 0.5 + 0.34 * Math.sin(t * 0.21), slim = 0.5 + 0.36 * Math.sin(t * 0.16 + 2.4), long = 80 + 14 * Math.sin(t * 0.13);
    const k = own[i * 4], wide = 4 + 19 * Math.exp(-(((k - fat) / 0.17) ** 2)) + 11 * Math.exp(-(((k - slim) / 0.13) ** 2)), roll = t * 0.4 + k * 3, u = own[i * 4 + 2], v = own[i * 4 + 3];
    const lx = (k - 0.5) * long + own[i * 4 + 1] * wide * 0.7, lz = Math.cos(k * 4.6 - t * 0.27) * 15 + (u * Math.cos(roll) - v * Math.sin(roll)) * wide;
    const y = this.y + Math.sin(k * 5.5 + t * 0.33) * 9 + (u * Math.sin(roll) + v * Math.cos(roll)) * wide * 0.7, [x, z] = aside(this.x + lx * c + lz * s, y, this.z - lx * s + lz * c, this.sim.balloon);
    out.x = x;
    out.y = y;
    out.z = z;
    return out;
  }
}
