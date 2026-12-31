import { SPECIES, within, type Hours } from '../data/animals';
import { FOLK, FREE, LIVES, PENNED, VILLAGERS, type Aim, type Role } from '../data/villagers';
import { listens, type Animal, type Herd } from './animals';
import { hears, looking, noticing } from './burnerNoise';
import type { Balloon } from './flight';
import type { Land } from './land';
import { mix, TAU, turn } from './math';
import { pickBy, type Rng } from './random';
import { own, riseOf } from './villageLife';
import { holds, outOf, type Built, type Plot, type Spot } from './villagePlan';
import { doorstep, porch, Ways } from './villageWays';
import type { Village, Villages } from './villages';

/** A place in the world with the way one looks there. */
interface Stop { at: Spot; /** The last steps, from the paths to a door, into a field or onto a bench. */ from?: Spot; face?: number; inside?: boolean; home?: boolean; sits?: boolean }

export interface Person {
  role: Role;
  /** World, and the same one step earlier. */
  x: number;
  z: number;
  dir: number;
  px: number;
  pz: number;
  pdir: number;
  speed: number;
  /** Phase of the steps. */
  stride: number;
  /** 0 indoors, 1 outside, in between in the door. */
  shown: number;
  /** Looking up at the balloon, 0 to 1. */
  looks: number;
  sits: boolean;
  /** The house they live in. */
  home: number;
  /** Differs from one to the other, 0 to 1. */
  own: number;
  /** What is left of the way, metres from the middle of the village, and what waits at its end. */
  way: Spot[];
  stop: Stop | null;
  /** Seconds until they go on. */
  left: number;
  /** Seconds they have looked at the balloon since it came. */
  seen: number;
  /** After a blast of the burner: seconds until they look up, and until they go on. */
  heard?: { in: number; left: number };
}
/** An animal of a village: it stays in its pen or around a place. */
interface Kept { animal: Animal; full: number; pen?: Plot; x: number; z: number; roam: number; to: Spot | null; out?: readonly [number, number] }

export interface Lived {
  village: Village;
  ways: Ways;
  people: Person[];
  kept: Kept[];
  /** The same animals, as those who draw and recognise herds want them. */
  herds: Herd[];
}

const { cos, sin, hypot, atan2, PI } = Math;
/** Heading from one place to another; 0 looks along x. */
const heading = (x: number, z: number, tx: number, tz: number) => atan2(z - tz, tx - x);

/**
 * People and animals of the villages near the balloon. Where they go follows from the hour, so nothing of it is saved: whoever
 * comes to a village finds everybody in the middle of their day. They never move the balloon.
 */
export class VillageFolk {
  readonly lived = new Map<string, Lived>();

  constructor(private readonly land: Land, private readonly villages: Villages, private readonly r: Rng) {}

  /** All animals near the balloon, by flock. */
  *herds(): Generator<Herd> {
    for (const l of this.lived.values()) yield* l.herds;
  }

  /** Villages come to life near the balloon. Does not need to run every step. */
  populate(b: Balloon, hour: number, wet: number): void {
    for (const [id, { village: v }] of this.lived) if (hypot(v.x - b.x, v.z - b.z) > FOLK.vanish) this.lived.delete(id);
    for (const v of this.villages.around(b.x, b.z, FOLK.appear)) if (!this.lived.has(v.id)) this.lived.set(v.id, this.settle(v, hour, wet));
  }

  /** skips: the clock runs far ahead of their steps, as on the landing screen. */
  step(b: Balloon, hour: number, wet: number, dt: number, skips = false): void {
    for (const l of this.lived.values()) {
      const { village: v } = l, low = b.y - v.y < FOLK.looks.gone;
      for (const p of l.people) this.live(l, p, b, low, hour, wet, dt, skips);
      for (const k of l.kept) this.roam(l, k, b, hour, dt);
    }
  }

  /** The burner roars: people close by look up, and the animals with them. */
  hear(b: Balloon): void {
    for (const { village: v, people, kept } of this.lived.values()) {
      for (const p of people) if (p.shown === 1 && hears(b, p.x, v.y, p.z)) p.heard = { in: noticing(this.r), left: looking(this.r) };
      for (const { animal: a, to } of kept) if (!to && listens(a) && hears(b, a.x, v.y, a.z)) Object.assign(a, { hears: true, left: noticing(this.r) });
    }
  }

  private settle(village: Village, hour: number, wet: number): Lived {
    const { r } = this, { plan } = village, l: Lived = { village, ways: new Ways(plan), people: [], kept: [], herds: [] };
    const homes = plan.houses.flatMap((h, n) => (['cottage', 'longhouse', 'corner', 'townHouse'].includes(h.id) ? [n] : []));
    for (const role of Object.keys(LIVES) as Role[]) for (let i = 0; i < LIVES[role].many; i++) {
      if ((role === 'smith' && !plan.houses.some((h) => h.id === 'smithy')) || (role === 'old' && !plan.oak) || (role === 'shepherd' && !plan.pens.length)) continue;
      const n = l.people.length, home = homes[Math.floor(own(village, n, 40) * homes.length)], [x, z] = doorstep(plan.houses[home]);
      const p: Person = { role, x: village.x + x, z: village.z + z, dir: 0, px: 0, pz: 0, pdir: 0, speed: 0, stride: r() * TAU, shown: 0, looks: 0, sits: false, home, own: own(village, n, 41), way: [], stop: null, left: 0, seen: 0 };
      l.people.push(p);
      if (this.isOut(l, p, hour, wet)) this.put(l, p);
      else p.stop = this.indoors(l, p);
      Object.assign(p, { px: p.x, pz: p.z, pdir: p.dir });
    }
    const herd = (list: readonly (readonly [id: string, many: number, size?: number, out?: Hours])[], where: Pick<Kept, 'pen' | 'x' | 'z' | 'roam' | 'out'>) => {
      const h: Herd = { all: [] };
      for (const [id, many, size = 1, out = where.out] of list) for (let i = 0; i < many; i++) {
        const to = this.spotFor(l, where), species = SPECIES[id], [least, most] = species.sizes ?? [1, 1], full = species.size * size * mix(least, most, r()), dir = r() * TAU;
        const x = village.x + to[0], z = village.z + to[1], away = !!out && !within(out, hour);
        const animal: Animal = { id, species, look: 0, size: away ? 0 : full, x, z, dir, px: x, pz: z, pdir: dir, turnTo: dir, state: 'graze', left: 1 + r() * 9, speed: 0, stride: r() * TAU, homeX: x, homeZ: z, up: away ? -2 : 0, pup: 0 };
        h.all.push(animal);
        l.kept.push({ ...where, out, animal, full, to: null });
      }
      l.herds.push(h);
    };
    for (const pen of plan.pens) herd(PENNED[pen.of], { pen, x: pen.x, z: pen.z, roam: 0 });
    FREE.forEach((f, i) => {
      if (own(village, i, 42) > f.share) return;
      const [x, z] = f.at === 'open' ? outOf(plan.open, 0, plan.open.half[1] * 0.35) : porch(plan.houses[homes[Math.floor(own(village, i, 43) * homes.length)]], 3.5);
      herd(f.of.map(([id, many, out]) => [id, many, 1, out]), { x, z, roam: f.roam, out: f.out });
    });
    return l;
  }

  /** Whether they are about at this hour, and not at their meal. */
  private isOut({ village }: Lived, p: Person, hour: number, wet: number): boolean {
    const { out: [from, to], noon } = LIVES[p.role], late = 0.5 * p.own;
    if (wet > FOLK.wet || hour < Math.max(from, riseOf(village, p.home)) + late || hour > to + late) return false;
    return !noon || !within([noon[0] + late, noon[1] + late], hour);
  }

  private indoors({ village: { plan } }: Lived, p: Person): Stop {
    const h = plan.houses[p.home];
    return { from: porch(h), at: doorstep(h), inside: true, home: true };
  }

  /** Puts someone right where they would be busy now. */
  private put(l: Lived, p: Person): void {
    const { village: v } = l, s = this.next(l, p) ?? this.indoors(l, p);
    [p.x, p.z] = [v.x + s.at[0], v.z + s.at[1]];
    p.dir = s.face ?? this.r() * TAU;
    p.shown = s.inside ? 0 : 1;
    p.stop = s;
    p.sits = !!s.sits;
    p.way = [];
    p.left = this.stay(p) * this.r();
  }

  private stay({ role }: Person): number {
    const [least, most] = LIVES[role].stays;
    return mix(least, most, this.r());
  }

  /** What someone does next. */
  private next(l: Lived, p: Person): Stop | null {
    const { aims } = LIVES[p.role];
    for (let t = 0; t < 5; t++) {
      const s = this.place(l, p, aims[Math.max(0, pickBy(aims.map(([, share]) => share), this.r))][0]);
      if (s && (s.from || !l.ways.blocked(s.at, 0.1))) return s;
    }
    const s = this.place(l, p, 'open')!;
    return l.ways.blocked(s.at, 0.1) ? null : s;
  }

  private place({ village: { plan }, ways }: Lived, p: Person, aim: Aim): Stop | null {
    const { r } = this, pick = <T>(a: readonly T[]): T | undefined => a[Math.floor(r() * a.length)], one = (id: Built['id']) => plan.small.filter((s) => s.id === id);
    /** Beside a plot, on the side given by u and v, looking at it. */
    const beside = (q: Plot, u: number, v: number, room = 0.8): Stop => {
      const at = outOf(q, u * (q.half[0] + room), v * (q.half[1] + room)), [x, z] = outOf(q, u * q.half[0] * 0.5, v * q.half[1] * 0.5);
      return { at, face: heading(...at, x, z) };
    };
    const around = (q: Plot | undefined, room?: number): Stop | null => {
      if (!q) return null;
      const k = 1.4 * r() - 0.7;
      return r() < 0.5 ? beside(q, r() < 0.5 ? -1 : 1, k, room) : beside(q, k, r() < 0.5 ? -1 : 1, room);
    };
    switch (aim) {
      case 'field': {
        const f = plan.fields.length ? plan.fields[Math.floor(p.own * 97) % plan.fields.length] : undefined; // everyone has a field of their own
        if (!f) return null;
        const v = (r() * 2 - 1) * 0.8, side = outOf(f, f.half[0] + 0.6, 0), other = outOf(f, -f.half[0] - 0.6, 0), s = hypot(...side) < hypot(...other) ? 1 : -1; // from the side of the village
        const from = outOf(f, s * (f.half[0] + 0.6), v * f.half[1]), at = outOf(f, s * (f.half[0] - 1.5 - r() * f.half[0]), v * f.half[1]);
        return ways.blocked(from) ? null : { from, at, face: heading(...from, ...at) + (r() - 0.5) };
      }
      case 'well': return around(one('well')[0]);
      case 'stall': { const s = pick(one('stall')); return s ? beside(s, (r() - 0.5) * 1.4, r() < 0.8 ? 1 : -1, 0.7) : null; }
      case 'garden': { const g = pick(one('garden')); return g ? around(g, 0.2) : null; }
      case 'pen': return around(pick(p.role === 'shepherd' ? plan.pens.filter((q) => q.of === 'sheep' || q.of === 'goats' || q.of === 'cattle') : plan.pens) ?? plan.pens[0], 0.9);
      case 'door': { const h = pick(plan.houses.filter((q, n) => n !== p.home && q.id !== 'bellTower' && q.id !== 'barn')); return h ? { from: porch(h), at: doorstep(h), inside: r() < 0.5, face: h.turn + PI / 2 } : null; }
      case 'forge': { const h = plan.houses.find((q) => q.id === 'smithy')!; return { from: outOf(h, 3.4, h.half[1] + 0.9), at: outOf(h, 3.4, 1.7), face: h.turn + PI / 2 + 0.6 }; }
      case 'bench': {
        const [x, z] = plan.oak!, a = TAU * p.own; // looks away from the tree
        return { from: [x + cos(a) * 5.4, z + sin(a) * 5.4], at: [x + cos(a) * 2.75, z + sin(a) * 2.75], face: -a, sits: true };
      }
      case 'open': { const q = plan.open; return { at: outOf(q, (r() * 2 - 1) * q.half[0] * 0.85, (r() * 2 - 1) * q.half[1] * 0.85) }; }
    }
  }

  /** Sets out for a place. Without a way there they stay where they are. */
  private go({ village: v, ways }: Lived, p: Person, s: Stop): boolean {
    const here: Spot = [p.x - v.x, p.z - v.z], out = p.stop?.from, way = ways.route(out ?? here, s.from ?? s.at);
    if (!way) return false;
    p.way = [...(out ? [out] : []), ...way, ...(s.from ? [s.at] : [])];
    p.stop = s;
    p.sits = false;
    return true;
  }

  /** Turns home on the way, from the next place they come to. */
  private turnBack({ ways }: Lived, p: Person, s: Stop): void {
    const way = ways.route(p.way[0], s.from!);
    if (way) Object.assign(p, { way: [p.way[0], ...way, s.at], stop: s });
  }

  private live(l: Lived, p: Person, b: Balloon, low: boolean, hour: number, wet: number, dt: number, skips: boolean): void {
    const { village: v } = l, kind = LIVES[p.role], { door, looks, basket } = FOLK, out = this.isOut(l, p, hour, wet);
    Object.assign(p, { px: p.x, pz: p.z, pdir: p.dir });
    if (skips) { // no time to walk: they go in or come out where they are
      p.shown = Math.max(0, Math.min(1, p.shown + (out ? dt : -dt) / door));
      if (!out && !p.shown) Object.assign(p, { stop: this.indoors(l, p), way: [], sits: false });
      else if (out && p.stop?.inside && p.shown <= dt / door) {
        this.put(l, p);
        p.shown = 0;
        Object.assign(p, { px: p.x, pz: p.z, pdir: p.dir });
      }
      p.speed = 0;
      return;
    }
    const dx = b.x - p.x, dz = b.z - p.z, away = hypot(dx, dz), high = low ? b.y - this.land.ground(p.x, p.z) : Infinity;
    if (away > looks.gone || high > looks.gone) p.seen = 0;
    const patience = mix(...looks.seconds, p.own) * ('waves' in VILLAGERS[p.role] ? looks.child : 1), curious = away < looks.near && high < looks.below && p.seen < patience;
    const { heard } = p, watches = p.shown === 1 && (curious || (!!heard && heard.in <= 0));
    if (heard && heard.in > 0) heard.in -= dt;
    else if (heard && (heard.left -= dt) <= 0) p.heard = undefined;
    p.looks += ((watches ? 1 : 0) - p.looks) * (1 - Math.exp(-dt * 4));
    if (!out && p.way.length > 1 && !p.stop?.home) this.turnBack(l, p, this.indoors(l, p));
    let speed = 0;
    if (watches) {
      if (curious) p.seen += dt;
      if (!p.sits) p.dir = turn(p.dir, heading(p.x, p.z, b.x, b.z), 1 - Math.exp(-dt * 4));
    } else if (p.way.length) {
      p.shown = Math.min(1, p.shown + dt / door);
      const [tx, tz] = p.way[0], wx = v.x + tx - p.x, wz = v.z + tz - p.z, d = hypot(wx, wz);
      speed = kind.walk * (0.9 + 0.2 * p.own) * (out || kind.walk > 2 ? 1 : FOLK.hurry) * Math.min(1, p.shown + 0.2);
      if (d <= speed * dt * 1.5) p.way.shift();
      if (d > 0.01) {
        const k = Math.min(1, (speed * dt) / d);
        p.x += wx * k;
        p.z += wz * k;
        p.dir = turn(p.dir, atan2(-wz, wx), 1 - Math.exp(-dt * 7));
      }
      if (!p.way.length) p.left = p.stop?.inside && !out ? 0 : this.stay(p);
    } else {
      const { stop } = p;
      if (stop?.inside) p.shown = Math.max(0, p.shown - dt / door);
      else {
        p.sits = !!stop?.sits;
        if (stop?.face !== undefined) p.dir = turn(p.dir, stop.face, 1 - Math.exp(-dt * 4));
      }
      p.left -= dt;
      if (out ? p.left <= 0 : !stop?.home) {
        const s = out ? this.next(l, p) : this.indoors(l, p);
        if (!s || !this.go(l, p, s)) {
          p.left = 4;
          if (!out) p.stop = { at: [p.x - v.x, p.z - v.z], inside: true, home: true }; // no way home: in at the nearest door
        }
      }
    }
    if (high < 6 && away < basket && !p.sits) { // steps aside for the basket
      const k = Math.min(basket - away, 3 * dt) / (away || 1);
      p.x -= dx * k;
      p.z -= dz * k;
    }
    p.speed = speed;
    p.stride += speed * dt * (2.9 / ('size' in VILLAGERS[p.role] ? 0.62 : 1));
  }

  /** A free place for an animal, metres from the middle of the village. */
  private spotFor({ ways }: Lived, { pen, x, z, roam }: Pick<Kept, 'pen' | 'x' | 'z' | 'roam'>): Spot {
    const { r } = this;
    if (pen) return outOf(pen, (r() * 2 - 1) * (pen.half[0] - 1.5), (r() * 2 - 1) * (pen.half[1] - 1.5));
    for (let t = 0; t < 12; t++) {
      const a = r() * TAU, d = roam * Math.sqrt(r()), p: Spot = [x + cos(a) * d, z + sin(a) * d];
      if (!ways.blocked(p, 0.9)) return p;
    }
    return [x, z];
  }

  private roam(l: Lived, k: Kept, b: Balloon, hour: number, dt: number): void {
    const { village: v, ways } = l, { animal: a, pen } = k, s = a.species, { flies } = s;
    Object.assign(a, { px: a.x, pz: a.z, pdir: a.dir, pup: a.up });
    if (k.out) { // to their roost for the night
      const there = within(k.out, hour);
      a.size = Math.max(0, Math.min(k.full, a.size + ((there ? 1 : -1) * k.full * dt) / FOLK.door));
      if (!a.size) a.up = -2;
      else if (a.up < 0) a.up = a.pup = 0;
      if (!there) return;
    }
    const here: Spot = [a.x - v.x, a.z - v.z], dx = b.x - a.x, dz = b.z - a.z, away = hypot(dx, dz), high = b.y - this.land.ground(a.x, a.z);
    a.left -= dt;
    if (flies && away < flies.shy && high < flies.below && a.state !== 'run') { // out of the way of the balloon, never into a house
      for (let t = 0; t < 8 && a.state !== 'run'; t++) {
        const w = atan2(-dz, -dx) + (this.r() - 0.5) * (0.8 + t * 0.6), to: Spot = [here[0] + cos(w) * flies.shy, here[1] + sin(w) * flies.shy];
        if (ways.clear(here, to)) Object.assign(k, { to }), a.state = 'run';
      }
    } else if (away < FOLK.basket && high < 6 && a.state !== 'run') {
      const to = pen ? this.spotFor(l, k) : ([here[0] - dx * 2, here[1] - dz * 2] as Spot);
      if (hypot(to[0] + v.x - b.x, to[1] + v.z - b.z) > away && (pen || ways.clear(here, to))) Object.assign(k, { to }), a.state = 'run';
    }
    if (a.hears && a.left <= 0) {
      Object.assign(a, { hears: undefined, left: looking(this.r) });
      if (!k.to) a.state = 'look';
    } else if (a.left <= 0 && !k.to) {
      const luck = this.r();
      a.left = 3 + this.r() * 12;
      if (luck < 0.45) {
        const to = this.spotFor(l, k);
        if (pen || ways.clear(here, to)) [k.to, a.state] = [to, 'walk'];
      } else a.state = luck < 0.85 ? 'graze' : 'look';
    }
    let want = 0;
    if (k.to) {
      const wx = k.to[0] - here[0], wz = k.to[1] - here[1], d = hypot(wx, wz);
      if (d < 0.4) {
        k.to = null;
        a.state = this.r() < 0.6 ? 'graze' : 'look';
        a.left = 3 + this.r() * 12;
      } else {
        want = a.state === 'run' ? s.run : s.walk;
        a.dir = turn(a.dir, atan2(-wz, wx), 1 - Math.exp(-dt * (a.state === 'run' ? 8 : 3)));
      }
    }
    a.speed += (want - a.speed) * (1 - Math.exp(-dt * 5));
    // straight for its aim, so that it never turns circles around it nor walks through a fence
    if (k.to && a.speed > 0.05) {
      const wx = k.to[0] - here[0], wz = k.to[1] - here[1], q = Math.min(1, (a.speed * dt) / (hypot(wx, wz) || 1));
      a.x += wx * q;
      a.z += wz * q;
    }
    a.stride += (a.speed * dt * 2.4) / Math.max(0.3, a.size);
    if (flies) { // hens and geese flutter as they run
      const top = a.state === 'run' ? flies.high : 0;
      a.up = Math.abs(top - a.up) < 0.02 ? top : a.up + (top - a.up) * (1 - Math.exp(-dt * 5));
    }
  }

  /** Height of the ground under someone, or of the floor of the smithy. */
  footing({ village: v }: Lived, x: number, z: number): number {
    const floor = v.plan.houses.find((h) => h.id === 'smithy' && holds(h, x - v.x, z - v.z, -1.2));
    return floor ? floor.y + 0.08 : this.land.ground(x, z);
  }
}
