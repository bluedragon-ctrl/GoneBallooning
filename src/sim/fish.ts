import { BIOMES } from '../data/biomes';
import { FISH, LEAPS, SCHOOLS, type SchoolKind, type Water } from '../data/fish';
import { within } from '../data/animals';
import { landmarkKind } from '../data/landmarks';
import { strongest, type Land } from './land';
import type { Landmark, Landmarks } from './landmarks';
import { cellsWithin, mix, smooth, TAU, turn } from './math';
import { fixedChance as chance, pickBy, type Rng, type Stream } from './random';
import { Recent } from './recent';

/** The places with fish by name, see Land.nameAt. Marshes, salt lakes, hot springs and the dark pools of the woods show none. */
const WATERS: Readonly<Record<string, Water>> = { Lake: 'lake', River: 'river', Stream: 'stream', Pond: 'pond', 'Mountain lake': 'high' };

/** A school of fish that swims round and round a long loop. */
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
}

export interface Spot { x: number; z: number; dir: number }

/** Where along its loop a school is, so many metres ahead of its middle. The same at the same time, whoever asks. */
export function along(s: School, time: number, ahead: number, out: Spot): Spot {
  const w = s.way * ((time * s.kind.speed + ahead) / s.a) * 1.25 + s.own, c = Math.cos(s.turn), q = Math.sin(s.turn);
  const u = s.a * Math.cos(w), v = s.b * Math.sin(w), du = -s.way * s.a * Math.sin(w), dv = s.way * s.b * Math.cos(w);
  out.x = s.x + u * c - v * q;
  out.z = s.z + u * q + v * c;
  out.dir = Math.atan2(-(du * q + dv * c), du * c - dv * q);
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

  within(x: number, z: number, reach: number): School[] {
    const near = (s: School | null) => (s && Math.hypot(s.x - x, s.z - z) < reach + s.a ? [s] : []);
    return [
      ...cellsWithin(x, z, reach, FISH.cell).flatMap(([i, j]) => near(this.cells.of(i + ',' + j, () => this.inCell(i, j)))),
      ...this.landmarks.around(x, z, reach).filter((l) => ['water', 'across', 'bank', 'shore', 'shoal'].includes(landmarkKind(l.kind).place)).flatMap((l) => near(this.cells.of('at ' + l.id, () => this.atLandmark(l)))),
    ];
  }

  private inCell(i: number, j: number): School | null {
    const { cell, share, tries } = FISH, r = this.stream.rngAt(i, j);
    if (r() > share) return null;
    const near = this.landmarks.around((i + 0.5) * cell, (j + 0.5) * cell, cell);
    for (let t = 0; t < tries; t++) {
      const s = this.settle((i + r()) * cell, (j + r()) * cell, r, near);
      if (s) return s;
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
    const odds = SCHOOLS.map((k) => (k.share[where] ?? 0) * (cold ? k.cold ?? 1 : 1)), solid = near.filter((n) => landmarkKind(n.kind).place !== 'across' && !landmarkKind(n.kind).afloat);
    const kind = SCHOOLS[Math.max(0, pickBy(odds, r))], many = r(), way = r() < 0.5 ? 1 : -1, own = r() * 1000, lies = r() * Math.PI, wide = kind.spread[1] + 0.5 * kind.long;
    for (const a of FISH.loops) for (const slim of FISH.slim) for (let k = 0; k < 4; k++) {
      const turn = lies + (k * Math.PI) / 4, b = a * slim, deep = this.depth(x, z, a, b, turn, wide, kind.deep, water, solid);
      if (!deep) continue;
      const share = Math.min(1, a / (1.3 * kind.spread[0])); // a short loop has room for fewer
      return { kind, x, z, a, b, turn, water, many: Math.max(1, Math.round(mix(kind.many[0], kind.many[1], many) * share)), deep, way, own };
    }
    return null;
  }

  /** Least depth along a loop, or 0 if somewhere it is too shallow or a landmark is in the way. */
  private depth(x: number, z: number, a: number, b: number, turn: number, wide: number, least: number, water: number, solid: readonly Landmark[]): number {
    const c = Math.cos(turn), s = Math.sin(turn);
    let deep = Infinity;
    for (let i = 0; i < 12; i++) {
      const w = ((i * 5) % 12) * (TAU / 12), u = (a + 0.5 * wide) * Math.cos(w), v = (b + wide) * Math.sin(w), px = x + u * c - v * s, pz = z + u * s + v * c, l = this.land.at(px, pz);
      deep = Math.min(deep, l.water === water ? l.water - l.h : 0);
      if (deep < least || (solid.length && this.landmarks.covers(px, pz, solid, 1))) return 0;
    }
    return deep;
  }
}
