import { CFG } from '../config';
import { BIOMES } from '../data/biomes';
import { FLOCKS, FORMATION, SOARERS, type AirBirdId } from '../data/smallLife';
import { dayLife, daylightAt, dryness } from './daylight';
import { formation, type Place } from './formation';
import { strongest } from './land';
import { clamp, fade, mix, TAU } from './math';
import { pickBy, type Rng } from './random';
import type { Simulation } from './simulation';
import { Wanderers } from './wanderers';
import { layerHeight } from './wind';

/*
 * Birds that show the air: flocks of grey geese and cranes at several heights, each flying the way the wind blows where it is,
 * and common buzzards and golden eagles that circle upwards where the sun makes the air rise. Those that wander alone are in
 * wanderers.ts and are listed with them. They never touch the balloon and are never saved. Numbers: src/data/smallLife.ts.
 */

export interface AirBird {
  readonly id: AirBirdId;
  x: number;
  y: number;
  z: number;
  dir: number;
  /** One step earlier, for smooth drawing. */
  px: number;
  py: number;
  pz: number;
  pdir: number;
  /** Times the model; less, down to 0, where it is far away, comes or goes. */
  size: number;
  /** How far it leans to one side, radians. */
  roll: number;
}
/** One that circles leans into its turn, radians. */
const LEANS = 0.45;

/** The same object for as long as they are the same birds. */
export interface AirGroup { birds: AirBird[]; /** They circle on still wings. */ circles: boolean }

/** Lowest and highest flight of the flocks, in wind layers. */
const LOWEST = 0.55, HIGHEST = CFG.wind.heights.length - 1, TOP = layerHeight(HIGHEST);
/** Steps from one look at the wind to the next, and from one search for rising air to the next. */
const FEELS = 10, SEEKS = 15;
/** A flock turns this fast at most, radians per second, or the ends of long arms would leap. */
const TURNS = 0.2;
/** Places looked at in one search. The best of TRIES is taken, at least so many metres away. */
const LOOKS = 4, TRIES = 60, NEAR = 120;
/** Height above the ground where a climb begins, and where lift is judged; speed of the glide back down. */
const LOW = 30, GLIDE = 2.5;

export const newBird = (id: AirBirdId): AirBird => ({ id, x: NaN, y: 0, z: 0, dir: 0, px: 0, py: 0, pz: 0, pdir: 0, size: 0, roll: 0 });
/** Moves a bird to its next place. */
export function put(a: AirBird, x: number, y: number, z: number, dir: number, size: number): void {
  const isNew = Number.isNaN(a.x);
  a.px = isNew ? x : a.x;
  a.py = isNew ? y : a.y;
  a.pz = isNew ? z : a.z;
  a.pdir = isNew ? dir : a.dir;
  a.x = x;
  a.y = y;
  a.z = z;
  a.dir = dir;
  a.size = size;
}

/** How one bird circles: how wide, how fast, where on the circle it starts and how far above the lowest. */
interface Soaring { radius: number; speed: number; from: number; above: number }

interface Flock { band: number; group: AirGroup; places: Place[]; /** The way it flies, radians from x towards z. */ way: number; x: number; y: number; z: number; /** The wind it flies in, and the lowest it may fly here. */ vx: number; vy: number; vz: number; low: number }
interface Circle { group: AirGroup; own: Soaring[]; x: number; y: number; z: number; seen: number; stays: boolean; down: boolean; rise: number; ground: number; there: boolean; tries: number; best: number; bx: number; bz: number }

export class AirBirds {
  /** All that are about now. */
  groups: AirGroup[] = [];
  private readonly flocks: Flock[] = Array.from({ length: FLOCKS.flocks }, (_, band) => ({ band, group: { birds: [], circles: false }, places: [], way: 0, x: Infinity, y: 0, z: 0, vx: 0, vy: 0, vz: 0, low: 0 }));
  private readonly circles: Circle[] = Array.from({ length: SOARERS.groups }, () => ({ group: { birds: [], circles: true }, own: [], x: 0, y: 0, z: 0, seen: 0, stays: false, down: false, rise: 0, ground: 0, there: false, tries: 0, best: 0, bx: 0, bz: 0 }));
  private readonly w = { x: 0, y: 0, z: 0 };
  private steps = 0;
  readonly wanderers: Wanderers;
  /** How many birds of the day are out, 0 to 1. */
  private out = 0;

  constructor(private readonly sim: Simulation, private readonly r: Rng, wandering: Rng) {
    this.wanderers = new Wanderers(sim, wandering);
  }

  /** Lists all that are about; also after one was put in from outside, by the debug panel. */
  list(): void {
    this.groups = [...this.flocks.map((f) => f.group), ...this.circles.filter((c) => c.there).map((c) => c.group), ...this.wanderers.groups];
  }

  step(dt: number): void {
    const { hour, weather } = this.sim;
    if (this.steps % FEELS === 0) this.out = dayLife(daylightAt(hour), weather.wet);
    let changed = this.steps === 0;
    for (const f of this.flocks) changed = this.fly(f, dt) || changed;
    this.circles.forEach((c, n) => { changed = this.circle(c, n, dt) || changed; });
    changed = this.wanderers.step(dt, this.out) || changed;
    if (changed) this.list();
    this.steps++;
  }
  /** True if another flock has taken its place. */
  private fly(q: Flock, dt: number): boolean {
    const { sim, w } = this, { balloon: b } = sim, { far, air } = FLOCKS, isNew = !(Math.hypot(q.x - b.x, q.z - b.z) <= far);
    if (isNew) this.arrive(q);
    if (isNew || (this.steps + q.band) % FEELS === 0) {
      sim.windAt(q.x, q.z, q.y, w);
      const k = isNew ? 1 : 0.35, speed = Math.hypot(w.x, w.z) || 1;
      q.vx += (w.x - q.vx) * k;
      q.vy += (w.y - q.vy) * k;
      q.vz += (w.z - q.vz) * k;
      q.low = sim.land.surface(q.x + (w.x / speed) * 60, q.z + (w.z / speed) * 60) + 18;
    }
    const speed = Math.hypot(q.vx, q.vz) || 1, to = Math.atan2(q.vz, q.vx), off = Math.atan2(Math.sin(to - q.way), Math.cos(to - q.way));
    q.way = isNew ? to : q.way + clamp(off, -TURNS * dt, TURNS * dt);
    const c = Math.cos(q.way), s = Math.sin(q.way);
    q.x += c * (speed + air) * dt;
    q.z += s * (speed + air) * dt;
    q.y = Math.min(TOP, q.y + q.vy * dt);
    if (q.y < q.low) q.y = Math.min(q.low, q.y + 8 * dt); // over a hill
    const size = FLOCKS.size * this.out * fade(Math.hypot(q.x - b.x, q.z - b.z), far), { birds } = q.group, [behind, beside] = FLOCKS.gap[birds[0].id as 'goose' | 'crane'], dir = Math.atan2(-s, c);
    birds.forEach((a, i) => {
      const [rank, out] = q.places[i], t = sim.time * FORMATION.rate + i * 2.4, sway = i ? FORMATION.sway : 0;
      const back = rank * behind + sway * Math.sin(t), aside = out * beside + sway * Math.sin(1.3 * t + i);
      put(a, q.x - c * back - s * aside, q.y + 0.4 * Math.sin(sim.time + Math.abs(out)), q.z - s * back + c * aside, dir, size);
    });
    return isNew;
  }

  /** Comes in from the side that lets it pass close to the balloon. */
  private arrive(q: Flock): void {
    const { sim, w, r } = this, { balloon: b } = sim, { flocks, air, far, birds, cranes, alone } = FLOCKS;
    const id = r() < cranes ? 'crane' : 'goose', many = r() < alone ? 1 : Math.round(mix(birds[0], birds[1], (r() + r()) / 2));
    q.group = { circles: false, birds: Array.from({ length: many }, () => newBird(id)) };
    q.places = formation(q.group.birds.length, r);
    q.y = Math.max(sim.land.surface(b.x, b.z) + 20, layerHeight(mix(LOWEST, HIGHEST, (q.band + r()) / flocks)));
    sim.windAt(b.x, b.z, q.y, w);
    const boost = 1 + air / (Math.hypot(w.x, w.z) || 1), a = Math.atan2(w.z * boost - b.vz, w.x * boost - b.vx), aside = r() * TAU, off = 40 + r() * 130, d = 0.9 * far - off;
    q.x = b.x + Math.cos(aside) * off - Math.cos(a) * d;
    q.z = b.z + Math.sin(aside) * off - Math.sin(a) * d;
  }

  /** True if the group has come or gone. */
  private circle(g: Circle, n: number, dt: number): boolean {
    const { sim, w } = this, { balloon: b } = sim, { far, weak, size } = SOARERS;
    const isNew = !g.there;
    if (isNew && ((this.steps + n) % SEEKS !== 0 || !this.seek(g))) return false;
    const away = Math.hypot(g.x - b.x, g.z - b.z);
    if (isNew || (this.steps + n) % FEELS === 0) {
      g.ground = sim.land.surface(g.x, g.z);
      g.stays = sim.sunLift(g.x, g.z, g.ground + LOW) > weak && dryness(sim.weather.wet) > 0 && away < far;
      sim.windAt(g.x, g.z, g.y, w);
      g.rise = w.y;
    }
    g.seen += ((g.stays ? 1 : 0) - g.seen) * (1 - Math.exp(-dt * 0.8));
    if (away > far * 1.1 || (!isNew && !g.stays && g.seen < 0.02)) {
      g.there = false;
      g.seen = 0;
      return true;
    }
    // they climb as fast as the air does, and glide back down once it no longer carries them
    if (g.rise < 0.3) g.down = true;
    if (g.y < g.ground + LOW) g.down = false;
    g.y = Math.max(g.ground + LOW - 1, g.y + (g.down ? -GLIDE : g.rise) * dt);
    const shown = size * g.seen * fade(away, far);
    g.group.birds.forEach((o, i) => {
      const { radius: r, speed, from, above } = g.own[i], a = (sim.time * speed) / r + from;
      o.roll = LEANS;
      put(o, g.x + Math.cos(a) * r, g.y + above, g.z + Math.sin(a) * r, -a - Math.PI / 2, shown);
    });
    return isNew;
  }

  /** Looks for rising air in the sun, a few places at a time. */
  private seek(g: Circle): boolean {
    const { sim, r } = this, { balloon: b, land } = sim, { far, good, eagles, birds, radius, speed, stack, uneven } = SOARERS;
    if (sim.sun.power <= 0 || !dryness(sim.weather.wet)) return false;
    for (let i = 0; i < LOOKS; i++, g.tries++) {
      const a = r() * TAU, d = mix(NEAR, 0.8 * far, r()), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
      if (this.circles.some((o) => o.there && Math.hypot(o.x - x, o.z - z) < 250)) continue;
      const rise = sim.sunLift(x, z, land.surface(x, z) + LOW);
      if (rise > g.best) Object.assign(g, { best: rise, bx: x, bz: z });
    }
    if (g.tries < TRIES) return false;
    const found = g.best > good;
    if (found) {
      const share = eagles[BIOMES[strongest(land.at(g.bx, g.bz).biome)].name] ?? 0, id = r() < share ? 'goldenEagle' as const : 'buzzard' as const;
      // where eagles are rare they are alone
      const many = id === 'goldenEagle' && share < 1 ? 1 : 1 + pickBy(birds[id], r);
      g.group = { circles: true, birds: Array.from({ length: many }, () => newBird(id)) };
      g.own = Array.from({ length: many }, (_, i) => ({ radius: mix(radius[0], radius[1], r()), speed: mix(speed[0], speed[1], r()), from: r() * TAU, above: i * stack + uneven * r() }));
      Object.assign(g, { there: true, down: false, x: g.bx, z: g.bz, y: land.surface(g.bx, g.bz) + mix(LOW, CFG.sunLift.low, r()) });
    }
    g.tries = g.best = 0;
    return found;
  }
}
