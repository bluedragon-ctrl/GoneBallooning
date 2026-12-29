import { BIOMES } from '../data/biomes';
import { WANDERERS, WANDERING, type Wanderer } from '../data/smallLife';
import { newBird, put, type AirGroup } from './airBirds';
import { dryness } from './daylight';
import { strongest } from './land';
import { fade, mix, TAU, turn } from './math';
import type { Rng } from './random';
import type { Simulation } from './simulation';

/*
 * Birds that wander alone on still wings and never land: the albatross over large water, the bearded vulture along mountain
 * slopes, the red kite over open land and the snow petrel over the snow. Each swings from side to side as it goes, stays near
 * the middle of its ground for a while, then flies away. They do not show the wind. Numbers: src/data/smallLife.ts.
 */

type Id = keyof typeof WANDERERS;
/** Steps from one look for a home to the next, and from one look at the ground to the next. */
const SEEKS = 30, FEELS = 10;
/** Where one may come, as a share of how far they are kept. */
const NEAR = [0.35, 0.75] as const;
/** Large water: deep enough here and this far to all four sides, metres. */
const WIDE = 45, DEEP = -1;
/** How close to the balloon one comes before it turns away: metres over the ground, and in height. */
const SHY = 45, SHY_HIGH = 25;
/** How fast it turns back to its ground or along a slope, how fast it climbs, m/s, and how far it leans for each radian a second. */
const STEERS = 0.5, CLIMBS = 5, BANK = 1.8;

interface One {
  readonly id: Id;
  group: AirGroup | null;
  /** Its way without the swinging, and the middle of its ground. */
  heading: number; hx: number; hz: number;
  x: number; y: number; z: number; dir: number;
  /** Height it wants above ground or water, the height it flies to, and which way round it follows slopes. */
  high: number; aim: number; side: number;
  /** When it came and when it flies away, and before when none is looked for. */
  since: number; until: number; after: number;
  seen: number; phase: number;
}

export class Wanderers {
  groups: AirGroup[] = [];
  private readonly all: One[] = (Object.keys(WANDERERS) as Id[]).map((id) => ({ id, group: null, heading: 0, hx: 0, hz: 0, x: 0, y: 0, z: 0, dir: 0, high: 0, aim: 0, side: 1, since: 0, until: 0, after: 0, seen: 0, phase: 0 }));
  private steps = 0;

  constructor(private readonly sim: Simulation, private readonly r: Rng) {}

  /** out = how many birds of the day are about, 0 to 1. True if one has come or gone. */
  step(dt: number, out: number): boolean {
    let changed = false;
    this.all.forEach((o, n) => {
      if (o.group) changed = this.fly(o, o.group, dt, out, n) || changed;
      else if ((this.steps + n * 7) % SEEKS === 0 && this.sim.time >= o.after && out > 0.5 && dryness(this.sim.weather.wet) > 0) changed = this.seek(o) || changed;
    });
    this.steps++;
    if (changed) this.groups = this.all.flatMap((o) => (o.group ? [o.group] : []));
    return changed;
  }

  /** Puts one of a kind at a place, whatever the land there. */
  add(id: Id, x: number, z: number): void {
    const o = this.all.find((w) => w.id === id)!;
    this.come(o, x, z);
    o.seen = 1;
    this.groups = this.all.flatMap((w) => (w.group ? [w.group] : []));
    this.sim.airBirds.list();
  }

  /** Whether this land suits one. */
  suits({ homes, water }: Wanderer, x: number, z: number): boolean {
    const { land } = this.sim;
    if (water) return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => land.footing(x + a * WIDE, z + b * WIDE) < DEEP);
    return this.r() < (homes?.[BIOMES[strongest(land.at(x, z).biome)].name] ?? 0);
  }

  /** Looks at one place. */
  private seek(o: One): boolean {
    const { sim, r } = this, { balloon: b } = sim, kind = WANDERERS[o.id];
    const a = r() * TAU, d = WANDERING.far * mix(NEAR[0], NEAR[1], r()), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
    if (!this.suits(kind, x, z)) return false;
    if (r() >= kind.chance) {
      o.after = sim.time + kind.rest;
      return false;
    }
    this.come(o, x, z);
    return true;
  }

  private come(o: One, x: number, z: number): void {
    const { sim, r } = this, kind = WANDERERS[o.id];
    o.group = { circles: false, birds: [newBird(o.id)] };
    o.heading = o.dir = r() * TAU;
    o.x = o.hx = x;
    o.z = o.hz = z;
    o.high = mix(kind.high[0], kind.high[1], r());
    o.y = o.aim = sim.land.surface(x, z) + o.high;
    o.side = r() < 0.5 ? -1 : 1;
    o.since = sim.time;
    o.until = sim.time + mix(kind.stays[0], kind.stays[1], r());
    o.phase = r() * TAU;
    o.seen = 0;
    put(o.group.birds[0], o.x, o.y, o.z, -o.dir, 0); // it has a place from the first step, and grows from there
  }

  /** True once it has gone. */
  private fly(o: One, group: AirGroup, dt: number, out: number, n: number): boolean {
    const { sim } = this, { balloon: b, land, time } = sim, kind = WANDERERS[o.id], { far, size } = WANDERING;
    const away = Math.hypot(o.x - b.x, o.z - b.z), leaving = time > o.until;
    o.seen += ((out > 0.5 ? 1 : 0) - o.seen) * (1 - Math.exp(-dt * 0.8));
    if (away > far || (o.seen < 0.02 && out <= 0.5)) {
      o.group = null;
      o.after = time + kind.rest;
      return true;
    }
    if ((this.steps + n) % FEELS === 0) {
      const ahead = land.surface(o.x + Math.cos(o.dir) * 60, o.z + Math.sin(o.dir) * 60);
      o.aim = Math.max(land.surface(o.x, o.z), ahead) + o.high;
      if (kind.contour) {
        // along the slope, the way round it has chosen
        const gx = land.surface(o.x + 25, o.z) - land.surface(o.x - 25, o.z), gz = land.surface(o.x, o.z + 25) - land.surface(o.x, o.z - 25);
        if (Math.hypot(gx, gz) > 8) o.heading = turn(o.heading, Math.atan2(gx, -gz) + (o.side < 0 ? Math.PI : 0), 0.2);
      }
    }
    // back to its ground, until it is time to fly on
    if (!leaving && Math.hypot(o.x - o.hx, o.z - o.hz) > kind.roams) o.heading = turn(o.heading, Math.atan2(o.hz - o.z, o.hx - o.x), 1 - Math.exp(-dt * STEERS));
    if (away < SHY && Math.abs(o.y - b.y) < SHY_HIGH) o.heading = turn(o.heading, Math.atan2(o.z - b.z, o.x - b.x), 1 - Math.exp(-dt * 3));
    const swung = o.heading + kind.swing * Math.sin(((time - o.since) * TAU) / kind.every + o.phase);
    const before = o.dir;
    o.dir = turn(o.dir, swung, 1 - Math.exp(-dt * 2));
    const turning = turn(0, o.dir - before, 1) / dt;
    o.x += Math.cos(o.dir) * kind.speed * dt;
    o.z += Math.sin(o.dir) * kind.speed * dt;
    o.y += Math.max(-CLIMBS * dt, Math.min(CLIMBS * dt, o.aim - o.y));
    const bird = group.birds[0];
    bird.roll = Math.max(-1.1, Math.min(1.1, turning * BANK));
    put(bird, o.x, o.y, o.z, -o.dir, size * o.seen * fade(away, far));
    return false;
  }
}
