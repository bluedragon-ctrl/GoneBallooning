import { SUNRISE, SUNSET } from '../data/light';
import { NIGHT_SKY, PLANETS, SIGHT_ODDS, SIGHTS, type PlanetId, type SightId, type SightKind } from '../data/nightSky';
import { nightAt } from './aurora';
import { daylightAt } from './daylight';
import { clamp, mix, mod, TAU } from './math';
import type { Stream } from './random';
import type { Point } from './sight';
import { skyWay } from './sun';
import { DAY_SECONDS, hourAt } from './time';

const N = NIGHT_SKY, RAD = Math.PI / 180, UP = Math.cos(N.tilt * RAD), NORTH = Math.sin(N.tilt * RAD);

/** A place among the stars, radians: away from the point the sky turns around, and along the circle there. */
export interface Star { away: number; along: number }
export interface PlacedSight extends Star { id: SightId; lean: number }
export interface PlacedPlanet { id: PlanetId; away: number; start: number; lean: number }
export interface Comet {
  /** Counted from the beginning of the world. */
  n: number;
  /** The night on which it is brightest. */
  best: number;
  /** 0 to 1 on this night. */
  strength: number;
  great: boolean;
  /** 0 to 1, for its colour. */
  hue: number;
  /** Radians, how far its tail leans to the left. */
  lean: number;
  /** Radians above the horizon. */
  height: number;
}
/** A shooting star: where it begins and ends, as directions, and how far it has come, 0 to 1. */
export interface ShootingStar { from: Point; to: Point; done: number }
/** Something in the sky that the glass stays on. pulls: it is drawn to the middle of the picture. */
export interface Hold { way(time: number, out: Point): Point; pulls: boolean }

/** A direction from radians clockwise from north and radians above the horizon. x points east, z south. */
const direction = (compass: number, height: number, out: Point): Point =>
  Object.assign(out, { x: Math.sin(compass) * Math.cos(height), y: Math.sin(height), z: -Math.cos(compass) * Math.cos(height) });

/** The night sky of a world. Only a sight; everything follows from the seed and the time, so nothing of it is saved. */
export class NightSky {
  readonly sights: readonly PlacedSight[];
  readonly planets: readonly PlacedPlanet[];
  /** The pole of the river of stars. */
  readonly river: Star;

  constructor(private readonly random: Stream) {
    const cell = (i: number, j: number, k = 0) => random.cell(i, j, k), ids = Object.keys(SIGHTS) as SightId[], sights: PlacedSight[] = [];
    const sure = new Set((['nebula', 'galaxy', 'figure'] as SightKind[]).map((kind, k) => { const of = ids.filter((id) => SIGHTS[id].kind === kind); return of[Math.floor(cell(0, k) * of.length)]; }));
    ids.forEach((id, i) => {
      if (!sure.has(id) && cell(1, i) >= SIGHT_ODDS[SIGHTS[id].kind]) return;
      let best: Star = { away: 0, along: 0 }, most = -Infinity;
      for (let t = 0; t < 60; t++) { // the place with the most room of these
        const s = { away: mix(N.away[0], N.away[1], cell(10 + i, t, 0)) * RAD, along: cell(10 + i, t, 1) * TAU };
        const room = Math.min(...sights.map((o) => apart(s, o) / RAD - SIGHTS[o.id].wide - SIGHTS[id].wide), 40) - Math.max(0, SIGHTS[id].wide + s.away / RAD - 90);
        if (room > most) { most = room; best = s; }
      }
      sights.push({ id, ...best, lean: (cell(2, i) * 2 - 1) * SIGHTS[id].lean * RAD });
    });
    this.sights = sights;
    this.planets = (Object.keys(PLANETS) as PlanetId[]).flatMap((id, i) => (cell(3, i) < PLANETS[id].odds ? [{ id, away: PLANETS[id].away * RAD, start: cell(4, i) * TAU, lean: (cell(5, i) - 0.5) * 0.8 }] : []));
    this.river = { away: mix(N.river[0], N.river[1], cell(6, 0)) * RAD, along: cell(6, 1) * TAU };
  }

  /** A sequence for how one part of this sky is painted. */
  rng(part: number) {
    return this.random.rngAt(1000, part);
  }

  /** How far the sky has turned, radians. */
  turnAt(time: number): number {
    return mod(time / DAY_SECONDS / N.turnDays, 1) * TAU;
  }

  /** Where a place among the stars is seen now. */
  wayTo({ away, along }: Star, time: number, out: Point): Point {
    const a = along + this.turnAt(time), y = Math.cos(away), z = -Math.sin(away) * Math.cos(a);
    return Object.assign(out, { x: Math.sin(away) * Math.sin(a), y: y * UP + z * NORTH, z: z * UP - y * NORTH });
  }

  /** The place among the stars that is seen this way now. */
  starAt(dir: Point, time: number): Star {
    const y = dir.y * UP - dir.z * NORTH, z = dir.z * UP + dir.y * NORTH;
    return { away: Math.acos(clamp(y, -1, 1)), along: Math.atan2(dir.x, -z) - this.turnAt(time) };
  }

  /** Planets wander among the stars. */
  planetAt({ id, away, start }: PlacedPlanet, time: number): Star {
    return { away, along: mod(start + (time / DAY_SECONDS) * PLANETS[id].pace * RAD, TAU) };
  }

  /** From -1, a thin crescent that grows, over 0, full, to 1. The same all night. */
  phaseOf(night: number): number {
    const { cycle } = N.moon, n = mod(night + Math.floor(this.random.cell(7, 0) * cycle), cycle);
    return (n / (cycle - 1)) * 2 - 1;
  }

  /** The comet of a night, if there is one. */
  cometOf(night: number): Comet | null {
    const { every: [least, most], grows, fades, great: G, height } = N.comet, mean = (least + most) / 2, first = Math.floor(night / mean);
    for (let n = Math.max(0, first - 1); n <= first + 1; n++) {
      const c = (k: number) => this.random.cell(8, n, k), best = Math.floor(mean * n + mean / 2 + (c(0) * (most - least)) / 2), great = c(1) < G.odds, stays = great ? G.longer : 1;
      const strength = 1 - Math.abs(night - best) / ((night < best ? grows : fades) * stays);
      if (strength > 0.1) return { n, best, strength, great, hue: c(2), lean: (c(3) - 0.5) * 1.3, height: mix(height[0], height[1], c(4)) * RAD };
    }
    return null;
  }

  /** Radians clockwise from north to a comet. */
  cometCompass(c: Comet, time: number): number {
    return this.random.cell(8, c.n, 5) * TAU + (time / DAY_SECONDS - c.best) * N.comet.drift * RAD;
  }

  shootingAt(time: number): ShootingStar | null {
    const { slot, odds, seconds, length } = N.shooting, i = Math.floor(time / slot), c = (k: number) => this.random.cell(9, i, k);
    if (c(0) >= odds) return null;
    const lasts = mix(seconds[0], seconds[1], c(1)), done = (time - i * slot - c(2) * (slot - lasts)) / lasts;
    if (done < 0 || done > 1) return null;
    const compass = c(3) * TAU, height = mix(28, 60, c(4)) * RAD, far = mix(length[0], length[1], c(5)) * RAD, slope = mix(0.15, 1.1, c(6)), side = c(7) < 0.5 ? -1 : 1, zero = { x: 0, y: 0, z: 0 };
    return { from: direction(compass, height, { ...zero }), to: direction(compass + (side * far * Math.cos(slope)) / Math.cos(height), height - far * Math.sin(slope), { ...zero }), done };
  }

  /** What the glass stays on when it is aimed this way at night: the moon, a planet or a comet within so many radians, or else the stars there. Null by day. */
  hold(dir: Point, time: number, within: number): Hold | null {
    const hour = hourAt(time);
    if (daylightAt(hour) > 0.5) return null;
    const at = { x: 0, y: 0, z: 0 }, comet = this.cometOf(nightAt(time)), bodies: { way: Hold['way']; wide: number }[] = this.planets.map((p) => ({ way: (t, out) => this.wayTo(this.planetAt(p, t), t, out), wide: 0.5 }));
    if (hour > SUNSET || hour < SUNRISE) bodies.push({ way: (t, out) => skyWay(hourAt(t), out), wide: N.moon.wide / 2 });
    if (comet) bodies.push({ way: (t, out) => direction(this.cometCompass(comet, t), comet.height, out), wide: 1 });
    let best = Infinity, way: Hold['way'] | null = null;
    for (const b of bodies) {
      b.way(time, at);
      const off = Math.acos(clamp(at.x * dir.x + at.y * dir.y + at.z * dir.z, -1, 1)) - b.wide * RAD;
      if (at.y > 0 && off < Math.min(within, best)) { best = off; way = b.way; }
    }
    if (way) return { way, pulls: true };
    const star = this.starAt(dir, time);
    return { way: (t, out) => this.wayTo(star, t, out), pulls: false };
  }
}

/** Radians between two places among the stars. */
export const apart = (a: Star, b: Star) => Math.acos(clamp(Math.cos(a.away) * Math.cos(b.away) + Math.sin(a.away) * Math.sin(b.away) * Math.cos(a.along - b.along), -1, 1));
