import { BIOMES } from '../data/biomes';
import { FISH, LEAPS, SCHOOLS, type SchoolKind, type Water } from '../data/fish';
import { within } from '../data/animals';
import { landmarkKind } from '../data/landmarks';
import { strongest, type Land } from './land';
import type { Landmark, Landmarks } from './landmarks';
import { cellsWithin, clamp, mix, mod, smooth, TAU, turn } from './math';
import { fixedChance as chance, pickBy, type Rng, type Stream } from './random';
import { Recent } from './recent';

/** The places with fish by name, see Land.nameAt. Marshes, salt lakes, hot springs and the dark pools of the woods show none. */
const WATERS: Readonly<Record<string, Water>> = { Lake: 'lake', River: 'river', Stream: 'stream', Pond: 'pond', 'Mountain lake': 'high' };

/*
 * How schools go about, much like the herds: they stay around a place for a while, swimming round a long loop, then swim off
 * along the water to another one, and in time come back the same way. The whole round is one closed track, so where a school
 * is follows from the time alone: nothing is stepped or saved.
 */

/** A loop around a place, or the way between two, points FISH.travel.step metres apart. from, sweep: angles on the loop. */
type Piece = { starts: number } & ({ stop: Stop; from: number } | { way: readonly Spot[] });
interface Stop { x: number; z: number; a: number; turn: number }
export interface Track {
  pieces: readonly Piece[];
  /** Seconds once round. */
  lasts: number;
  /** A circle around all of it. */
  x: number;
  z: number;
  r: number;
}

/** A school of fish that stays in a long loop, and may swim from there to others. */
export interface School {
  kind: SchoolKind;
  /** The middle of its loop, half its length and width, how it lies, and the height of the water. */
  x: number;
  z: number;
  a: number;
  b: number;
  turn: number;
  water: number;
  many: number;
  /** Least depth of the water along the loop. */
  deep: number;
  /** 1 or -1: which way round. */
  way: number;
  /** A number of its own, for all chances in how it moves. */
  own: number;
  /** Null if it stays in its one loop. */
  track: Track | null;
}

export interface Spot { x: number; z: number; dir: number }

/** A loop is left at its side, where it swims this much faster than `speed`, and so it does on its way. */
const PACE = 1.25;

/** A point of a loop and the way it goes there, by the angle on the loop. */
function onLoop(s: School, stop: Stop, w: number, out: Spot): Spot {
  const c = Math.cos(stop.turn), q = Math.sin(stop.turn);
  const u = stop.a * Math.cos(w), v = s.b * Math.sin(w), du = -s.way * stop.a * Math.sin(w), dv = s.way * s.b * Math.cos(w);
  out.x = stop.x + u * c - v * q;
  out.z = stop.z + u * q + v * c;
  out.dir = Math.atan2(-(du * q + dv * c), du * c - dv * q);
  return out;
}

/** Where a school is, so many metres ahead of its middle. The same at the same time, whoever asks. */
export function along(s: School, time: number, ahead: number, out: Spot): Spot {
  const { track, kind: { speed } } = s;
  if (!track) return onLoop(s, s, s.way * ((time * speed + ahead) / s.a) * PACE + s.own, out);
  const t = mod(time + ahead / speed + s.own, track.lasts);
  let n = track.pieces.length - 1;
  while (track.pieces[n].starts > t) n--;
  const piece = track.pieces[n], since = t - piece.starts;
  if ('stop' in piece) return onLoop(s, piece.stop, piece.from + s.way * ((since * speed) / piece.stop.a) * PACE, out);
  const { way } = piece, at = Math.min((since * speed * PACE) / FISH.travel.step, way.length - 1.000001), k = Math.floor(at), f = at - k, p = way[k], q = way[k + 1];
  // each way keeps to its own side of the line, so that it joins the sides of the loops
  const dir = turn(p.dir, q.dir, f), side = s.way * s.b;
  out.x = mix(p.x, q.x, f) - side * Math.sin(dir);
  out.z = mix(p.z, q.z, f) - side * Math.cos(dir);
  out.dir = dir;
  return out;
}

/** One fish of a school. hurry: how much it makes way, 0 to 1. */
export interface Swimmer extends Spot { y: number; long: number; hurry: number }

/** Where one fish of a school swims. It makes way for the balloon. At time 0 all keep still in their school. */
export function swimmer(s: School, i: number, time: number, t: number, balloon: Readonly<{ x: number; y: number; z: number }>, out: Swimmer): Swimmer {
  const { kind: k } = s, own = s.own + i * 1.618, a = TAU * chance(own, 1), r = Math.sqrt(chance(own, 2));
  const { within: near, by, below } = FISH.shy, shy = smooth(below[0], below[1], balloon.y - s.water) * Math.min(1, s.b / 5), narrow = Math.min(1, s.b / (1.4 * k.spread[1] + 0.1));
  const ahead = r * Math.cos(a) * k.spread[0] * Math.min(1, s.a / (1.3 * k.spread[0] + 0.1)) + 0.6 * Math.sin(t * 0.23 + own);
  const side = (r * Math.sin(a) * k.spread[1] + 0.35 * k.long * Math.sin(t * 0.31 + own * 3)) * mix(0.4, 1, narrow);
  along(s, time, ahead, out);
  out.x += side * Math.sin(out.dir);
  out.z += side * Math.cos(out.dir);
  out.dir += 0.13 * Math.sin(t * 0.47 + own * 5);
  out.hurry = 0;
  const dx = out.x - balloon.x, dz = out.z - balloon.z, d = Math.hypot(dx, dz);
  if (shy > 0 && d < near) {
    out.hurry = shy * (1 - d / near);
    out.x += (dx / (d + 0.1)) * by * out.hurry;
    out.z += (dz / (d + 0.1)) * by * out.hurry;
    out.dir = turn(out.dir, Math.atan2(-dz, dx), 0.8 * out.hurry);
  }
  out.y = s.water - Math.min(mix(k.under[0], k.under[1], chance(own, 4)), s.deep - 0.4);
  out.long = k.long * mix(0.8, 1.2, chance(own, 5));
  return out;
}

const GRAVITY = 9.8;

/** A jump, or a ring where a fish takes a fly: where and which way it began, how long ago, and for a jump how it flies. */
export interface Leap extends Spot {
  age: number;
  /** A number of its own, for all chances in how it looks. */
  own: number;
  /** 0 to 1, the higher the later in the order of rings. */
  luck: number;
  /** Null for a ring alone. Upward speed and speed over the water in m/s, and seconds in the air. */
  jump: { up: number; on: number; lasts: number } | null;
}

/** The jumps and rings of a school that may still be seen. All follow from the time, so they need no memory. */
export function leaps(s: School, time: number, hour: number, calm: number): Leap[] {
  const { every, lanes, jump, ring, busy, hours, high } = LEAPS, { kind: k } = s, often = calm * (hours.some((h) => within(h, hour)) ? busy : 1), out: Leap[] = [];
  if (often < 0.02) return out;
  for (let lane = 0; lane < lanes; lane++) {
    const own = s.own + lane * 31.7, beat = time / every + chance(own, 7), n = Math.floor(beat), luck = chance(own + n * 0.731, 8), jumps = !!k.jumps && luck < jump * often;
    if (!jumps && luck > (jump + ring) * Math.min(often, 2.5)) continue;
    const age = (beat - n) * every, spot = along(s, time - age, (chance(own + n, 9) - 0.5) * 1.6 * k.spread[0], { x: 0, z: 0, dir: 0 });
    const up = Math.sqrt(2 * GRAVITY * (high * k.long + 0.3)), lasts = (2 * up) / GRAVITY;
    out.push({ ...spot, age, own: own + n, luck: luck / (jump + ring), jump: jumps ? { up, on: (1.7 * k.long) / lasts, lasts } : null });
  }
  return out;
}

/** Where a fish is that has jumped and not yet come down, and how it tilts, or null. */
export function inAir({ x, z, dir, age, jump }: Leap, water: number): { x: number; y: number; z: number; tilt: number } | null {
  if (!jump || age >= jump.lasts) return null;
  const { up, on } = jump;
  return { x: x + Math.cos(dir) * on * age, y: water + up * age - 0.5 * GRAVITY * age * age, z: z - Math.sin(dir) * on * age, tilt: Math.atan2(up - GRAVITY * age, on * 1.6) };
}

/** Where the schools of fish live: in squares of the map, and at every landmark on the water. They move nothing and are never saved. */
export class Fishes {
  private readonly cells = new Recent<string, School | null>(1200);

  constructor(private readonly land: Land, private readonly stream: Stream, private readonly landmarks: Landmarks) {}

  /** All schools that come within reach on their rounds. */
  within(x: number, z: number, reach: number): School[] {
    const near = (s: School | null) => {
      if (!s) return [];
      const { x: sx, z: sz } = s.track ?? s, r = s.track?.r ?? s.a;
      return Math.hypot(sx - x, sz - z) < reach + r ? [s] : [];
    };
    return [
      ...cellsWithin(x, z, reach + FISH.travel.roam, FISH.cell).flatMap(([i, j]) => near(this.cells.of(i + ',' + j, () => this.inCell(i, j)))),
      ...this.landmarks.around(x, z, reach).filter((l) => ['water', 'across', 'bank', 'shore', 'shoal'].includes(landmarkKind(l.kind).place)).flatMap((l) => near(this.cells.of('at ' + l.id, () => this.atLandmark(l)))),
    ];
  }

  private inCell(i: number, j: number): School | null {
    const { cell, share, tries } = FISH, r = this.stream.rngAt(i, j);
    if (r() > share) return null;
    const near = this.landmarks.around((i + 0.5) * cell, (j + 0.5) * cell, cell);
    for (let t = 0; t < tries; t++) {
      const s = this.settle((i + r()) * cell, (j + r()) * cell, r, near);
      if (s) return this.roam(s, this.stream.rngAt(i, j, 2));
    }
    return null;
  }

  private atLandmark(l: Landmark): School | null {
    const r = this.stream.rngAt(Math.round(l.x), Math.round(l.z), 1), near = this.landmarks.around(l.x, l.z, 200), from = landmarkKind(l.kind).place === 'across' ? 0 : 0.5 * landmarkKind(l.kind).radius;
    for (let t = 0; t < 40; t++) {
      const a = t * 2.4 + r(), d = from + FISH.landmark * Math.sqrt(t / 40) + 4, s = this.settle(l.x + d * Math.cos(a), l.z + d * Math.sin(a), r, near);
      if (s) return s;
    }
    return null;
  }

  /** What kind of water this is, if fish live in it. */
  private waterAt(x: number, z: number): Water | null {
    if (this.land.footing(x, z) > -0.9) return null;
    return WATERS[this.land.nameAt(x, z)] ?? null;
  }

  /** A school with room for its loop at this place. */
  private settle(x: number, z: number, r: Rng, near: readonly Landmark[]): School | null {
    const where = this.waterAt(x, z);
    if (!where) return null;
    const l = this.land.at(x, z), water = l.water, cold = FISH.cold.includes(BIOMES[strongest(l.biome)].name);
    const odds = SCHOOLS.map((k) => (k.share[where] ?? 0) * (cold ? k.cold ?? 1 : 1)), solid = this.solid(near);
    const kind = SCHOOLS[Math.max(0, pickBy(odds, r))], many = r(), way = r() < 0.5 ? 1 : -1, own = r() * 1000, lies = r() * Math.PI, wide = kind.spread[1] + 0.5 * kind.long;
    for (const a of FISH.loops) for (const slim of FISH.slim) for (let k = 0; k < 4; k++) {
      const turn = lies + (k * Math.PI) / 4, b = a * slim, deep = this.depth(x, z, a, b, turn, wide, kind.deep, water, solid);
      if (!deep) continue;
      const share = Math.min(1, a / (1.3 * kind.spread[0])); // a short loop has room for fewer
      return { kind, x, z, a, b, turn, water, many: Math.max(1, Math.round(mix(kind.many[0], kind.many[1], many) * share)), deep, way, own, track: null };
    }
    return null;
  }

  /** Gives a school places to swim to from its home, if the water leads anywhere. */
  private roam(s: School, r: Rng): School {
    const { stops, roam } = FISH.travel, solid = this.solid(this.landmarks.around(s.x, s.z, roam + 60));
    const all: Stop[] = [{ x: s.x, z: s.z, a: s.a, turn: s.turn + (r() < 0.5 ? Math.PI : 0) }], ways: Spot[][] = [];
    let deep = s.deep;
    while (all.length < stops) {
      const next = this.swimOff(s, all[all.length - 1], r, solid);
      if (!next) break;
      all.push(next.stop);
      ways.push(next.way);
      deep = Math.min(deep, next.deep);
    }
    // a home that leads nowhere may still lead the other way
    if (all.length === 1) {
      const back = { ...all[0], turn: all[0].turn + Math.PI }, next = this.swimOff(s, back, r, solid);
      if (!next) return s;
      all[0] = back;
      all.push(next.stop);
      ways.push(next.way);
      deep = Math.min(deep, next.deep);
    }
    return { ...s, deep, track: this.track(s, all, ways, r) };
  }

  /** A way from a stop, on along its loop's length, turning as the water does, to a place with room for another loop. */
  private swimOff(s: School, from: Stop, r: Rng, solid: readonly Landmark[]): { stop: Stop; way: Spot[]; deep: number } | null {
    const { step, roam } = FISH.travel, { kind, b, water } = s, [least, most] = kind.travels.far, long = mix(least, most, r());
    const way: Spot[] = [{ x: from.x, z: from.z, dir: -from.turn }], depths: number[] = [s.deep];
    // gently, or the fish on the inner side of a wide loop's lane would have to swim backwards
    const sharpest = Math.min(0.34, (0.45 * step) / b);
    let h = from.turn, bend = 0;
    for (let n = 1; n * step <= long; n++) {
      if (n % 5 === 1) bend = (r() - 0.5) * sharpest;
      const last = way[n - 1];
      let found = false;
      // first the way it leans to, then more and more to either side; the first step goes straight out of the loop
      for (const off of n === 1 ? [0] : [0, 0.5, -0.5, 1, -1]) {
        const g = h + (n === 1 ? 0 : clamp(bend + off * sharpest, -sharpest, sharpest)), x = last.x + step * Math.cos(g), z = last.z + step * Math.sin(g);
        if (Math.hypot(x - s.x, z - s.z) > roam) continue;
        const room = this.room(x, z, g, b, kind.deep, water, solid);
        if (!room || !this.room(x + 2 * step * Math.cos(g), z + 2 * step * Math.sin(g), g, b, kind.deep, water, solid)) continue;
        way.push({ x, z, dir: -g });
        depths.push(room);
        h = g;
        found = true;
        break;
      }
      if (!found) break;
    }
    // the loop at its end lies along the last step; if there is no room, it turns back sooner
    for (let n = way.length - 1; n * step >= least * 0.6; n--) {
      const end = way[n], lies = -end.dir;
      if (!WATERS[this.land.nameAt(end.x, end.z)]) continue;
      for (const a of FISH.loops) {
        if (a < 1.5 * b) break; // the loops come longest first; one wider than long would be raced round at its ends
        const deep = this.depth(end.x, end.z, a, b, lies, kind.spread[1] + 0.5 * kind.long, kind.deep, water, solid);
        if (!deep) continue;
        const points = way.slice(0, n + 1);
        // each point looks halfway between the step to it and the step on
        for (let i = 1; i < n; i++) points[i] = { ...points[i], dir: turn(way[i].dir, way[i + 1].dir, 0.5) };
        points[n] = { ...end };
        return { stop: { x: end.x, z: end.z, a, turn: lies }, way: points, deep: Math.min(deep, ...depths.slice(0, n + 1)) };
      }
    }
    return null;
  }

  /** Depth of this water at a place, or 0 if it is less than least or a landmark is there. */
  private deepAt(x: number, z: number, least: number, water: number, solid: readonly Landmark[]): number {
    const l = this.land.at(x, z), deep = l.water === water ? l.water - l.h : 0;
    return deep < least || (solid.length && this.landmarks.covers(x, z, solid, 1)) ? 0 : deep;
  }

  /** Depth here if a school can pass, both on its way there and back, or 0. */
  private room(x: number, z: number, heading: number, side: number, least: number, water: number, solid: readonly Landmark[]): number {
    let deep = Infinity;
    for (const k of [-side - 1, 0, side + 1]) {
      const at = this.deepAt(x - k * Math.sin(heading), z + k * Math.cos(heading), least, water, solid);
      if (!at) return 0;
      deep = Math.min(deep, at);
    }
    return deep;
  }

  /** The whole round: out from home to the last stop and back, staying a while at each. */
  private track(s: School, stops: readonly Stop[], ways: readonly Spot[][], r: Rng): Track {
    const { kind: { speed, travels: { stays } }, way: round } = s, pieces: Piece[] = [], last = stops.length - 1;
    // angles at which a loop is left, on the way out and on the way back
    const out = (-round * Math.PI) / 2, home = -out;
    let lasts = 0;
    const stay = (n: number, from: number) => {
      const stop = stops[n], once = (TAU * stop.a) / (PACE * speed), end = n === 0 || n === last;
      // at either end of the round it comes in on one side and leaves on the other
      const turns = Math.round(mix(stays[0], stays[1], r()) / once) + (end ? 0.5 : 0);
      pieces.push({ starts: lasts, stop, from });
      lasts += turns * once;
    };
    const go = (way: readonly Spot[]) => {
      pieces.push({ starts: lasts, way });
      lasts += ((way.length - 1) * FISH.travel.step) / (PACE * speed);
    };
    stay(0, home);
    for (let n = 0; n < last; n++) {
      go(ways[n]);
      stay(n + 1, out);
    }
    for (let n = last - 1; n >= 0; n--) {
      go([...ways[n]].reverse().map((p) => ({ ...p, dir: p.dir + Math.PI })));
      if (n) stay(n, home);
    }
    const x = stops.reduce((v, p) => v + p.x, 0) / stops.length, z = stops.reduce((v, p) => v + p.z, 0) / stops.length;
    const reach = Math.max(...[...stops, ...ways.flat()].map((p) => Math.hypot(p.x - x, p.z - z) + ('a' in p ? p.a : s.b)));
    return { pieces, lasts, x, z, r: reach };
  }

  private solid(near: readonly Landmark[]): Landmark[] {
    return near.filter((n) => landmarkKind(n.kind).place !== 'across' && !landmarkKind(n.kind).afloat);
  }

  /** Least depth along a loop, or 0 if somewhere it is too shallow or a landmark is in the way. */
  private depth(x: number, z: number, a: number, b: number, turn: number, wide: number, least: number, water: number, solid: readonly Landmark[]): number {
    const c = Math.cos(turn), s = Math.sin(turn);
    let deep = Infinity;
    for (let i = 0; i < 12; i++) {
      const w = ((i * 5) % 12) * (TAU / 12), u = (a + 0.5 * wide) * Math.cos(w), v = (b + wide) * Math.sin(w), at = this.deepAt(x + u * c - v * s, z + u * s + v * c, least, water, solid);
      if (!at) return 0;
      deep = Math.min(deep, at);
    }
    return deep;
  }
}
