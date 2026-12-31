import { within, type HerdKind } from '../data/animals';
import { BIOMES } from '../data/biomes';
import { FISHERS, LODGES, SHORE, SHORE_HERDS, type ShoreKind, type ShoreWater } from '../data/shores';
import { strongest, type Land } from './land';
import type { Landmarks } from './landmarks';
import { cellsWithin, circleOf, mix, smooth, TAU } from './math';
import { fixedChance, pickBy, type Stream } from './random';
import { Recent } from './recent';

interface Place { x: number; z: number }
/** A place where water and land meet: deep enough to swim, and the bank beside it. */
export interface Shore { water: Place; bank: Place; /** Height of the water. */ y: number; name: ShoreWater; /** Its large biome, and whether that is not blended with another. */ land: string; pure: boolean; /** Whether it is a lake in green land close to the Dry steppe. */ bySteppe: boolean }
export interface Lodge extends Place { /** Height of the water. */ y: number; turn: number }
/** A fishing eagle's place: the middle of its circle, over deep water. */
export interface Fisher extends Place { y: number; way: number; own: number }
export interface Flight extends Place {
  /** Height above the water. */
  up: number;
  /** 1 while it is down at the water. */
  low: number;
  /** Size of the fish it carries, 0 to 1. */
  fish: number;
  /** Seconds since it struck, or before it does if below 0. */
  since: number;
}

const DRY = 0.15, GREEN: readonly string[] = ['Meadow', 'Wild wood'];
const oddsAt = (k: ShoreKind, { name, land, pure, bySteppe }: Shore) => {
  const here = bySteppe && k.bySteppe !== undefined ? k.bySteppe : k.elsewhere === 0 && !pure ? 0 : (k.lands?.[land] ?? k.elsewhere ?? 1);
  return k.share * (k.waters[name] ?? 0) * here;
};

/** Shores with their animals, beaver lodges and fishing eagles. The same in a world whoever asks; nothing here is saved. */
export class Shores {
  private readonly shores = new Recent<string, Shore | null>(1500);
  private readonly dens = new Recent<string, Lodge | null>(400);
  private readonly fishers = new Recent<string, Fisher | null>(200);

  constructor(private readonly land: Land, private readonly stream: Stream, private readonly landmarks: Landmarks) {}

  shoreIn(i: number, j: number): Shore | null {
    return this.shores.of(i + ',' + j, () => this.findShore(i, j));
  }

  /** Which herd is met at the shore of this map cell at this hour, one id per animal. */
  herdAt(i: number, j: number, hour: number): { shore: Shore; ids: string[] } | null {
    const shore = this.shoreIn(i, j);
    if (!shore) return null;
    const r = this.stream.rngAt(i, j, 1), odds = SHORE_HERDS.map((k) => (k.hours && !within(k.hours, hour) ? 0 : oddsAt(k, shore)));
    const kind = SHORE_HERDS[pickBy(odds, r)];
    return kind ? { shore, ids: members(kind, r) } : null;
  }

  /** Whether herds with this animal can be met at a shore. */
  suits(id: string, shore: Shore): boolean {
    return SHORE_HERDS.some((k) => k.of.some(([one]) => one === id) && oddsAt(k, shore) > 0);
  }

  lodges(x: number, z: number, reach: number): Lodge[] {
    return this.around(this.dens, x, z, reach, LODGES.cell, (i, j) => this.findLodge(i, j));
  }

  eagles(x: number, z: number, reach: number): Fisher[] {
    return this.around(this.fishers, x, z, reach, FISHERS.cell, (i, j) => this.findFisher(i, j));
  }

  /** The nearest water deep enough to dive into, in a straight line over the bank. */
  waterNear(x: number, z: number, reach = 24): Place | null {
    for (let d = 0; d <= reach; d += 1.5) for (let k = 0; k < (d ? 12 : 1); k++) {
      const px = x + d * Math.cos((k / 12) * TAU), pz = z + d * Math.sin((k / 12) * TAU);
      if (this.land.footing(px, pz) < -SHORE.deep) return { x: px, z: pz };
    }
    return null;
  }

  private around<T extends Place>(cells: Recent<string, T | null>, x: number, z: number, reach: number, size: number, find: (i: number, j: number) => T | null): T[] {
    return cellsWithin(x, z, reach, size).flatMap(([i, j]) => {
      const p = cells.of(i + ',' + j, () => find(i, j));
      return p && Math.hypot(p.x - x, p.z - z) < reach ? [p] : [];
    });
  }

  private biome(x: number, z: number): string {
    return BIOMES[strongest(this.land.at(x, z).biome)].name;
  }

  /** How high dry ground lies above a water whose surface is at y; under any water, how deep. */
  above(x: number, z: number, y: number): number {
    const { h, water } = this.land.at(x, z);
    return h < water ? h - water : h - y;
  }

  private findShore(i: number, j: number): Shore | null {
    const { cell, share, empty, tries, bank, deep: usual, shallow } = SHORE, r = this.stream.rngAt(i, j), luck = r(), { land } = this;
    if (luck > share) return null;
    for (let t = 0; t < tries; t++) {
      const x = (i + r()) * cell, z = (j + r()) * cell;
      const under = -land.footing(x, z);
      if (under < Math.min(usual, ...Object.values(shallow))) continue;
      const name = land.nameAt(x, z) as ShoreWater, deep = shallow[name] ?? usual, y = land.at(x, z).water;
      if (under < deep || !SHORE_HERDS.some((k) => k.waters[name])) continue;
      for (let d = 3; d <= bank; d += 3) for (let k = 0; k < 8; k++) {
        const c = Math.cos((k / 8) * TAU), s = Math.sin((k / 8) * TAU), px = x + d * c, pz = z + d * s, h = this.above(px, pz, y), next = this.above(px + 4 * c, pz + 4 * s, y);
        // a low bank that goes on a little, no cliff
        if (h < DRY || h > 1.6 || land.at(px, pz).rock > 0.4 || next < DRY || next > 3) continue;
        if (this.landmarks.covers(px, pz, undefined, 4) || this.landmarks.covers(x, z, undefined, 4)) continue;
        const home = this.biome(px, pz);
        if (luck > share * (1 - (empty[home] ?? 0))) return null;
        let swim = 0; // as close to the bank as the water is deep enough
        while (swim + 3 < d && land.footing(x + (swim + 3) * c, z + (swim + 3) * s) < -deep) swim += 3;
        const bySteppe = name === 'Lake' && GREEN.includes(home) && [0.5, 1].some((near) => circleOf(px, pz, near * SHORE.steppe).some(([a, b]) => this.biome(a, b) === 'Dry steppe'));
        return { name, land: home, bySteppe, pure: Math.max(...land.at(px, pz).biome) > 0.75, y, water: { x: x + swim * c, z: z + swim * s }, bank: { x: px + c, z: pz + s } };
      }
    }
    return null;
  }

  private findLodge(i: number, j: number): Lodge | null {
    const { cell, share, tries, waters, lands, room } = LODGES, r = this.stream.rngAt(i, j, 2), luck = r(), { land } = this;
    if (luck > share) return null;
    for (let t = 0; t < tries; t++) {
      const x = (i + r()) * cell, z = (j + r()) * cell, turn = r() * TAU, h = land.footing(x, z);
      if (h > 0.6 || h < -4) continue;
      // in the shallows: from the place found to where the water is as deep as it should be
      for (let d = 0; d < 16; d += 2) {
        const px = x + d * Math.cos(turn), pz = z + d * Math.sin(turn), deep = -land.footing(px, pz);
        if (deep < 0.35 || deep > 1 || !waters.includes(land.nameAt(px, pz))) continue;
        if (luck > share * (lands[this.biome(px, pz)] ?? 0) || this.landmarks.covers(px, pz, undefined, room + 4) || !this.waterNear(px, pz, 12)) break;
        return { x: px, z: pz, y: land.at(px, pz).water, turn };
      }
    }
    return null;
  }

  private findFisher(i: number, j: number): Fisher | null {
    const { cell, share, tries, notIn } = FISHERS, r = this.stream.rngAt(i, j, 3), { land } = this;
    if (r() > share) return null;
    for (let t = 0; t < tries; t++) {
      const x = (i + r()) * cell, z = (j + r()) * cell;
      if (land.footing(x, z) > -1.5 || !['Lake', 'River', 'Mountain lake'].includes(land.nameAt(x, z)) || notIn.includes(this.biome(x, z)) || this.landmarks.covers(x, z, undefined, 30)) continue;
      if (circleOf(x, z, 15).some(([px, pz]) => land.footing(px, pz) > -0.7)) continue;
      return { x, z, y: land.at(x, z).water, way: r() < 0.5 ? 1 : -1, own: r() * 1000 };
    }
    return null;
  }
}

export function members({ of, alone }: HerdKind, r: () => number): string[] {
  const q = alone ? r() : 1;
  if (alone && q < alone) return [of[Math.floor((q / alone) * of.length)][0]];
  return of.flatMap(([id, least, most]) => Array<string>(least + Math.floor(r() * (most - least + 1))).fill(id));
}

/** Where a fishing eagle flies: over trees on the shore, not through them. */
export const fisherHeight = (land: Land, e: Fisher, at: Flight): number => Math.max(e.y + at.up, land.surface(at.x, at.z) + 15 * (1 - at.low));

/** Where a fishing eagle is at this time: round its circle, and once in each turn down to the water and up again. */
export function fishing(e: Fisher, time: number, out: Flight): Flight {
  const { round, high, speed, every, stoop, strike, back, luck, eats } = FISHERS, now = (time + e.own) / every, n = Math.floor(now), t = (now - n) * every;
  const at = (s: number) => e.own + (e.way * s * speed) / round, a = at(time);
  const k = smooth(stoop, strike - 0.7, t) * (1 - smooth(strike + 0.8, back, t)), over = at(time - t + stoop + 2), go = 9.5 * (t - strike);
  out.x = e.x + mix(round * Math.cos(a), -go * Math.cos(over), k);
  out.z = e.z + mix(round * Math.sin(a), -go * Math.sin(over), k);
  out.up = mix(high + 5 * Math.sin(time * 0.11 + e.own), 0.9, k);
  out.low = k;
  out.since = t - strike;
  out.fish = t > strike && fixedChance(Math.floor(e.own) + n, 5) < luck ? 1 - smooth(eats[0], eats[1], t) : 0;
  return out;
}
