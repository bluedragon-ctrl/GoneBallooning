import { CFG } from '../config';
import { GIANTS, SPECIES, within, type GiantKind, type HerdKind, type Species } from '../data/animals';
import { LANDING } from '../data/landing';
import { BIOMES, MOUNTAINS, SITES } from '../data/biomes';
import { LODGES, SHORE } from '../data/shores';
import { hears, looking, noticing } from './burnerNoise';
import type { Balloon } from './flight';
import { strongest, type Land } from './land';
import { landmarkKind } from '../data/landmarks';
import type { Landmarks } from './landmarks';
import { cellsWithin, circleOf, clamp, smooth, TAU, turn } from './math';
import { patchAt } from './patches';
import { Outings, type Leg } from './outings';
import { Flights, type Air, type Flock } from './flights';
import type { Plants } from './plants';
import { fixedChance, pickBy, type Rng, type Stream } from './random';
import { members, type Lodge, type Shores } from './shores';
import { snowLineIn } from './snow';
import { Travels, type Roam } from './travels';

/** Whether it is free to raise its head. A viper has no ears. */
export const listens = (a: Animal) => a.state !== 'run' && a.up === 0 && !a.air && !a.outing && !a.species.travels?.still;

type AnimalState = 'graze' | 'look' | 'walk' | 'run';

export interface Animal {
  id: string;
  species: Species;
  /** Which of the coats of its species it has, and its own size. */
  look: number;
  size: number;
  x: number;
  z: number;
  dir: number;
  /** Position and heading one step earlier, for smooth drawing. */
  px: number;
  pz: number;
  pdir: number;
  turnTo: number;
  state: AnimalState;
  /** Seconds until it changes its mind. */
  left: number;
  /** It has heard the burner and raises its head as soon as `left` is over. */
  hears?: boolean;
  speed: number;
  /** Phase of its steps. */
  stride: number;
  /** Where it was first met: the burrow of those that dig, the place on the bank of those that dive. */
  homeX: number;
  homeZ: number;
  /** Height above the ground or water, for those that fly, and one step earlier. Below 0 in a burrow. */
  up: number;
  pup: number;
  /** Seconds it still keeps its way around something, and to which side it went last, 1 or -1. */
  aside?: number;
  side?: number;
  /** On its way back to its herd. */
  strayed?: boolean;
  /** The burrow it uses now, or where it dives from its bank. */
  hole?: { x: number; z: number };
  /** Those that dive: seconds since it last went under or came up, and where that was. */
  dived?: number;
  ring?: { x: number; z: number };
  /** What it is about to do at its burrow or in the water, and seconds until the next time. */
  outing?: Leg[];
  due?: number;
  /** Its way through the air to another water. */
  air?: Air;
  /** Long bodies: where the head has been, newest first, one place every TRAIL metres; the body lies along it. */
  trail?: { x: number; y: number; z: number }[];
  /** How far the head has gone, metres. */
  gone?: number;
  /** On its way through the air around the balloon: height above the sea, how far around it is, radians, and whether it is going home. */
  tour?: { y: number; around: number; home: boolean };
}

/** Herds of the mountains go this far up into the snow, metres. */
const SNOWY = 12;
/** A giant's ledge: how high it lies at least, how far above the snow line at most, and how far and deep the land drops beside it. */
const LEDGE = { least: 32, snowy: 20, away: 38, drop: 13 };
/** What soars: seconds it watches the balloon before it takes off, and rests after it has come home; how close the balloon may come to a resting one; how far it follows; steepest climb. */
const SOAR = { watch: 3, rest: 70, shy: 32, far: 420, climb: 5.5 };
/** Metres between the places a long body remembers. */
export const TRAIL = 0.5;
/** A long body winds: its head swings this far to both sides, radians, once in this many metres. */
const SWING = 0.85, WAVE = 19;
const swing = (gone: number) => SWING * Math.cos((gone / WAVE) * TAU);

export interface Herd {
  all: Animal[];
  /** They stay inside this circle: a flock in its pen. */
  pen?: { x: number; z: number; r: number };
  giant?: GiantKind;
  /** Where it stays or goes, if it goes about. */
  roam?: Roam;
  /** Those that fly from water to water: their roost, and when they fly on. */
  flock?: Flock;
}

/** Whether all of them can fly: swans stay with their young. */
const canFly = ({ all }: Herd) => all.every((a) => a.species.flies);

/** What decides who is about. */
export interface Moment {
  hour: number;
  /** Lost sunlight, 0 to 1, see WeatherState. */
  dark: number;
}

/** Picks a herd by chance among those that are about at this hour, in this patch of their biome, and in land this warm. */
export function pickHerd(kinds: readonly HerdKind[], hour: number, r: Rng, patch?: number, warm?: number): string[] {
  const about = kinds.filter((k) => (!k.hours || within(k.hours, hour)) && (!k.patches || patch === undefined || k.patches.includes(patch)) && (!k.warm || warm === undefined || (warm >= k.warm[0] && warm < k.warm[1])));
  return members(about[pickBy(about.map((k) => k.share), r)] ?? about[about.length - 1], r);
}

/** What tells an animal from others of its species. It comes from where it is first met, so the draws that make up a herd stay the same. */
function ownLook({ coats, size, sizes: [least, most] = [1, 1] }: Species, x: number, z: number): { look: number; size: number } {
  const n = Math.round(x * 8) + Math.round(z * 8) * 0.618;
  let q = fixedChance(n, 1) * (coats?.reduce((sum, [share]) => sum + share, 0) ?? 0);
  return { look: Math.max(0, coats?.findIndex(([share]) => (q -= share) < 0) ?? 0), size: size * (least + (most - least) * fixedChance(n, 2)) };
}

function newAnimal(id: string, x: number, z: number, i: number, r: Rng): Animal {
  const dir = r() * TAU;
  return { id, species: SPECIES[id], ...ownLook(SPECIES[id], x, z), x, z, dir, px: x, pz: z, pdir: dir, turnTo: dir, state: i % 3 === 0 ? 'look' : 'graze', left: 2 + r() * 6, speed: 0, stride: r() * 6, homeX: x, homeZ: z, up: 0, pup: 0, hole: SPECIES[id].digs && { x, z } };
}

/** Lays a long body out behind its head, as if it had come that way. */
function layOut(a: Animal, land: Land): Animal {
  const { long } = a.species;
  if (!long) return a;
  let { x, z } = a;
  a.gone = 0;
  a.trail = Array.from({ length: Math.ceil(long / TRAIL) + 3 }, (_, i) => {
    if (i) {
      const dir = a.dir + swing((0.5 - i) * TRAIL);
      x -= Math.cos(dir) * TRAIL;
      z += Math.sin(dir) * TRAIL;
    }
    return { x, y: land.ground(x, z), z };
  });
  return a;
}

const about = (k: GiantKind, now: Moment) => within(k.hours, now.hour) && (!k.clear || now.dark < 0.3);

/** Animals farther away than CLOSE metres look out for obstacles only once in so many steps, because that is most of the work. They look 4 m ahead and walk a few centimetres a step. */
const SELDOM = 8, CLOSE = 150;

/** Herds appear near the balloon and vanish behind it. */
export class Wildlife {
  readonly herds = new Set<Herd>();
  /** Chunks already looked at; null where no herd lives. */
  private readonly cells = new Map<string, Herd | null>();
  private readonly pens = new Map<string, Herd>();
  /** The same as cells for places at a shore, and for lodges. */
  private readonly banks = new Map<string, Herd | null>();
  /** Beaver lodges near the balloon. */
  private lodges: Lodge[] = [];
  /** The same for giants: null where none is about now, 'none' where none ever is. */
  private readonly giants = new Map<string, Herd | null | 'none'>();
  private steps = 0;
  /** The hour of the last renew(). */
  private renewed = -1;
  private readonly travels: Travels;
  private readonly outings: Outings;
  private readonly flights: Flights;
  /** As populate() was last told. */
  private now: Moment = { hour: 12, dark: 0 };

  constructor(
    private readonly land: Land,
    private readonly plants: Plants,
    private readonly landmarks: Landmarks,
    private readonly shores: Shores,
    private readonly stream: Stream,
    private readonly motion: Rng,
    travels: Rng,
    outings: Rng,
    flights: Rng,
  ) {
    this.travels = new Travels(land, landmarks, travels, (x, z) => this.home(x, z), (x, z, s) => this.shut(x, z, s));
    this.flights = new Flights(land, shores, flights, (x, z, s) => this.blocked(x, z, s), (x, z) => landmarks.covers(x, z, undefined, 8), (x, z, id) => this.lives(x, z, id), this.herds);
    this.outings = new Outings(land, outings, (x, z, s) => landmarks.covers(x, z, undefined, 1) || (!!s.swims && this.atLodge(x, z)), (a, dx, dz, speed, dt) => this.headFor(a, dx, dz, speed, dt));
  }

  get trackedCells(): number {
    return this.cells.size + this.giants.size + this.banks.size;
  }

  add(x: number, z: number, ids: readonly string[], r: Rng): Herd {
    const herd: Herd = { all: [] };
    if (SPECIES[ids[0]].swims) { // to the nearest water
      const pool = Array.from({ length: 60 }, (_, i) => ({ x: x + 8 * Math.sqrt(i) * Math.cos(i * 2.4), z: z + 8 * Math.sqrt(i) * Math.sin(i * 2.4) })).find((p) => this.land.footing(p.x, p.z) < -0.9);
      if (!pool) return herd;
      ({ x, z } = pool);
    }
    ids.forEach((id, i) => {
      const species = SPECIES[id], a = i * 2.4, d = 3 + i * (species.size < 0.7 || species.body === 'hare' || (species.flies && species.travels!.gap < 3.2) ? 1.1 : 1.6), ax = x + Math.cos(a) * d, az = z + Math.sin(a) * d;
      // no burrow on a steep slope
      if (species.digs && Math.hypot(this.land.ground(ax + 1.5, az) - this.land.ground(ax - 1.5, az), this.land.ground(ax, az + 1.5) - this.land.ground(ax, az - 1.5)) > 1.4) return;
      if ((species.swims ? this.unfit(ax, az, species) : this.land.footing(ax, az) < Math.min(0.6, species.lowest)) || this.landmarks.covers(ax, az, undefined, 3)) return;
      herd.all.push(newAnimal(id, ax, az, i, r));
    });
    if (herd.all.length) this.herds.add(this.travels.settle(herd));
    return herd;
  }

  /** Which herds live at a place, in which patch of a land with zones, and how warm it is. Null where none does. */
  private home(x: number, z: number): { kinds: readonly HerdKind[]; patch?: number; warm: number; share: number } | null {
    const l = this.land.at(x, z), biome = BIOMES[strongest(l.biome)], { warm } = l, above = l.h - snowLineIn(warm);
    if (l.h < l.water + 0.2 || (biome.patches?.byHeight ? above > SNOWY : l.h - l.lift > 60)) return null;
    let kinds: readonly HerdKind[] = biome.herds;
    SITES.forEach((s, k) => { if (s.cover && l.site[k] > s.nameFrom) kinds = s.cover.herds; });
    return { kinds, patch: biome.patches?.byHeight ? patchAt(this.land.noise, biome.patches, x, z, above) : undefined, warm, share: biome.herdShare ?? 1 };
  }

  /** Whether herds with this animal can be met there. Undefined where no herd lives at all. */
  private lives(x: number, z: number, id: string): boolean | undefined {
    const home = this.home(x, z);
    return home?.kinds.some((k) => k.of.some(([one]) => one === id) && (!k.patches || home.patch === undefined || k.patches.includes(home.patch)));
  }

  /** Adds and removes herds. Cheap, but does not need to run every step. */
  populate(b: Balloon, now: Moment): void {
    const S = CFG.world.chunk, { appear, vanish, herdChance } = CFG.animals;
    const far = (x: number, z: number) => Math.hypot(x - b.x, z - b.z);
    this.now = now;
    this.populateGiants(b, now);
    for (const h of this.herds) if (!h.giant && far(h.all[0].x, h.all[0].z) > vanish) this.herds.delete(h);
    for (const [key, h] of this.cells) {
      const [i, j] = key.split(',').map(Number);
      if (far((i + 0.5) * S, (j + 0.5) * S) > vanish && !(h && this.herds.has(h))) this.cells.delete(key);
    }
    this.populatePens(b);
    this.populateShores(b, now);
    const c0 = Math.floor(b.x / S), c1 = Math.floor(b.z / S), R = Math.ceil(appear / S);
    for (let i = c0 - R; i <= c0 + R; i++) for (let j = c1 - R; j <= c1 + R; j++) {
      const key = i + ',' + j;
      if (this.cells.has(key) || far((i + 0.5) * S, (j + 0.5) * S) > appear) continue;
      this.cells.set(key, null);
      const r = this.stream.rngAt(i, j);
      const luck = r();
      if (luck > herdChance) continue;
      const x = (i + 0.2 + r() * 0.6) * S, z = (j + 0.2 + r() * 0.6) * S, home = this.home(x, z);
      if (!home || luck > herdChance * home.share) continue;
      const herd = this.add(x, z, pickHerd(home.kinds, now.hour, r, home.patch, home.warm), r);
      if (herd.all.length) this.cells.set(key, herd);
    }
  }

  /** For time that is skipped: herds farther off make way for those of the hour. populate() then brings these. Each place is asked once an hour. */
  renew(b: Balloon, now: Moment): void {
    const hour = Math.floor(now.hour), far = (h: Herd) => Math.hypot(h.all[0].x - b.x, h.all[0].z - b.z) > LANDING.renewBeyond;
    if (hour === this.renewed) return;
    this.renewed = hour;
    for (const h of this.herds) if (!h.pen && far(h) && !(h.giant && about(h.giant, now))) this.herds.delete(h);
    for (const map of [this.cells, this.banks]) for (const [key, h] of map) if (!h || !this.herds.has(h)) map.delete(key);
  }

  /** Herds of the shores, and beavers in the evening. */
  private populateShores(b: Balloon, now: Moment): void {
    const { appear, vanish } = CFG.animals, S = SHORE.cell, far = (x: number, z: number) => Math.hypot(x - b.x, z - b.z);
    this.lodges = this.shores.lodges(b.x, b.z, appear);
    for (const l of this.lodges) {
      const key = 'lodge ' + l.x + ' ' + l.z;
      if (this.banks.has(key) || !within(LODGES.beavers.hours!, now.hour)) continue;
      const r = this.stream.rngAt(Math.round(l.x), Math.round(l.z), 2);
      this.banks.set(key, this.settle(members(LODGES.beavers, r), () => l, r, LODGES.room));
    }
    for (const [i, j] of cellsWithin(b.x, b.z, appear, S)) {
      const key = i + ',' + j;
      if (this.banks.has(key) || far((i + 0.5) * S, (j + 0.5) * S) > appear) continue;
      const met = this.shores.herdAt(i, j, now.hour);
      this.banks.set(key, met && this.settle(met.ids, (s) => (s.swims ? met.shore.water : met.shore.bank), this.stream.rngAt(i, j, 3), 0, met.shore.y));
    }
    for (const [key, h] of this.banks) {
      if (h && this.herds.has(h)) continue;
      const [i, j] = key.split(',').map(Number), lodge = key.startsWith('lodge');
      if (lodge ? !this.lodges.some((l) => key === 'lodge ' + l.x + ' ' + l.z) : far((i + 0.5) * S, (j + 0.5) * S) > vanish) this.banks.delete(key);
    }
  }

  /** Puts each animal at the nearest place around its part of the shore that suits it. near = metres it stays away from there, y = height of the water. */
  private settle(ids: readonly string[], where: (s: Species) => { x: number; z: number }, r: Rng, near = 0, y = 0): Herd | null {
    const herd: Herd = { all: [] };
    ids.forEach((id, i) => {
      const species = SPECIES[id], { x, z } = where(species), first = r() * TAU;
      for (let t = 0; t < 14; t++) {
        const a = first + (i + t) * 2.4, d = near + 1.5 * Math.sqrt(i + t) + 0.5, ax = x + Math.cos(a) * d, az = z + Math.sin(a) * d;
        if (this.blocked(ax, az, species) || (!species.swims && this.shores.above(ax, az, y) > 3) || herd.all.some((o) => Math.hypot(o.x - ax, o.z - az) < 1.3)) continue;
        const hole = species.dives && !species.swims ? this.shores.waterNear(ax, az) : undefined;
        if (hole === null) continue;
        herd.all.push({ ...newAnimal(id, ax, az, i, r), hole });
        break;
      }
    });
    if (!herd.all.length) return null;
    this.herds.add(this.travels.settle(herd));
    return herd;
  }

  /** Flocks in the pens of landmarks near the balloon. */
  private populatePens(b: Balloon): void {
    const { appear } = CFG.animals;
    for (const l of this.landmarks.around(b.x, b.z, appear)) {
      const { pen } = landmarkKind(l.kind), key = 'pen ' + l.id;
      if (!pen || this.pens.has(key)) continue;
      const c = Math.cos(l.turn), s = Math.sin(l.turn), x = l.x + pen.x * c + pen.z * s, z = l.z - pen.x * s + pen.z * c;
      const r = this.stream.rngAt(Math.round(l.x), Math.round(l.z), 1), herd: Herd = { all: [], pen: { x, z, r: pen.r } };
      pen.flock.forEach((id, i) => {
        const a = i * 2.4 + r(), d = pen.r * 0.85 * Math.sqrt((i + 0.5) / pen.flock.length);
        herd.all.push(newAnimal(id, x + Math.cos(a) * d, z + Math.sin(a) * d, i, r));
      });
      this.herds.add(herd);
      this.pens.set(key, herd);
    }
    for (const [key, h] of this.pens) if (!this.herds.has(h)) this.pens.delete(key);
  }

  private populateGiants(b: Balloon, now: Moment): void {
    const { cell: S, appear, vanish } = CFG.animals.giants, far = (p: { x: number; z: number }) => Math.hypot(p.x - b.x, p.z - b.z);
    for (const h of this.herds) if (h.giant) {
      const d = far(h.all[0]);
      // when their time is over they go, but never before the player's eyes
      if (d > vanish || (d > 0.6 * appear && !about(h.giant, now))) this.herds.delete(h);
    }
    for (const [key, h] of this.giants) {
      const [i, j] = key.split(',').map(Number);
      if (h && h !== 'none' && !this.herds.has(h)) this.giants.set(key, null);
      if (Math.max(Math.abs((i + 0.5) * S - b.x), Math.abs((j + 0.5) * S - b.z)) > S / 2 + vanish) this.giants.delete(key);
    }
    for (const [i, j] of cellsWithin(b.x, b.z, appear, S)) GIANTS.forEach((kind, n) => {
      const key = i + ',' + j + ',' + n;
      if (this.giants.get(key) || !about(kind, now)) return;
      const spot = this.giantIn(i, j, n);
      if (!spot) return this.giants.set(key, 'none');
      if (far(spot) > appear) return;
      const r = this.stream.rngAt(i, j, 20 + n), herd: Herd = { giant: kind, all: kind.herd
        ? kind.herd.map((id, k) => newAnimal(id, spot.x + Math.cos(k * 2.4) * (2 + k * 1.4) * (kind.spread ?? 1), spot.z + Math.sin(k * 2.4) * (2 + k * 1.4) * (kind.spread ?? 1), k, r))
        : [layOut(newAnimal(kind.id, spot.x, spot.z, 1, r), this.land)] };
      this.herds.add(herd);
      this.giants.set(key, herd);
    });
  }

  /** Where the giant of this kind lives in a map cell, if there is one: level, open ground in its own biome. */
  giantIn(i: number, j: number, n: number): { x: number; z: number } | null {
    const { cell: S, share } = CFG.animals.giants, r = this.stream.rngAt(i, j, 10 + n), kind = GIANTS[n], { room: own = 1, lowest, long = 0, swims } = SPECIES[kind.id], room = kind.herd ? 10 * Math.sqrt(kind.spread ?? 1) : own;
    if (r() > (kind.share ?? share)) return null;
    for (let t = 0; t < (kind.tries ?? (kind.ledge ? 90 : 16)); t++) {
      const x = (i + r()) * S, z = (j + r()) * S;
      if (this.land.bare.nameAt(x, z) !== kind.home || this.landmarks.covers(x, z, undefined, room + 6 + long)) continue;
      // room for all of a long body, whichever way it lies
      if (long && Array.from({ length: 24 }, (_, k) => this.land.bare.ground(x + Math.cos(k * 0.785) * long * (0.3 + 0.25 * (k % 3)), z + Math.sin(k * 0.785) * long * (0.3 + 0.25 * (k % 3)))).some((h) => h < lowest)) continue;
      const around = circleOf(x, z, room + 1, 6).map(([px, pz]) => this.land.bare.ground(px, pz));
      if (swims ? Math.max(...around) > lowest : Math.min(...around) < lowest + 1 || Math.max(...around) > (kind.ledge ? 200 : 45) || Math.max(...around) - Math.min(...around) > 2.5) continue;
      if (kind.ledge && !this.onLedge(x, z)) continue;
      if (!this.land.untouched(x, z, room + 4 + long) || !this.free(x, z, room + 1)) continue;
      return { x, z };
    }
    return null;
  }

  /** High up but not deep in the snow, with land that drops away on some side. */
  private onLedge(x: number, z: number): boolean {
    const { h, warm, biome } = this.land.bare.at(x, z);
    if (biome[MOUNTAINS] < 0.6 || h < LEDGE.least || h > snowLineIn(warm) + LEDGE.snowy) return false;
    return circleOf(x, z, LEDGE.away).some(([px, pz]) => this.land.bare.ground(px, pz) < h - LEDGE.drop);
  }

  step(b: Balloon, dt: number): void {
    this.steps++;
    for (const l of this.lodges) this.keepOff(l.x, l.z, LODGES.room, LODGES.top, b, dt);
    for (const h of this.herds) {
      if (!h.pen && h.all[0].species.gallops && h.all[0].state !== 'run' && this.motion() < dt / 40) {
        const dir = this.motion() * TAU, left = 5 + this.motion() * 5;
        for (const a of h.all) Object.assign(a, { state: 'run', turnTo: dir + (this.motion() - 0.5) * 0.3, left: left + this.motion() });
      }
      const able = canFly(h);
      if (!able || !this.flights.step(h, b, this.now, dt)) this.travels.step(h, b, dt);
      for (const a of h.all) {
        if (h.giant && a.species.soars) this.stepSoaring(a, h.giant, b, dt);
        else if (h.giant && !h.giant.herd) this.stepGiant(a, h.giant, b, dt);
        else if (a.air && this.flights.fly(a, h, b, dt)) continue;
        else if (able && this.stepFlight(a, h, b, dt)) continue;
        else if (a.species.dives && this.stepDive(a, h, b, dt)) continue;
        else if (a.species.digs && this.stepBurrow(a, h, b, dt)) continue;
        else this.stepAnimal(a, h, b, dt);
      }
    }
  }

  /** The burner roars: animals close by stop and look up, one after the other. Those on their way, hidden, in the air or fleeing do not, nor do giants. */
  hear(b: Balloon): void {
    for (const h of this.herds) {
      if ((h.giant && !h.giant.herd) || h.roam?.trip) continue;
      for (const a of h.all) if (listens(a) && hears(b, a.x, this.land.surface(a.x, a.z), a.z)) Object.assign(a, { hears: true, left: noticing(this.motion) });
    }
  }

  /** Giants rest until the balloon comes near, then wander about. They let it come close, and push it gently aside. */
  private stepGiant(a: Animal, kind: GiantKind, b: Balloon, dt: number): void {
    const { motion, land } = this, { room = 1, top = 1, walk } = a.species, d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d > kind.wakes * 1.6) a.state = 'graze';
    else if (d < kind.wakes && (a.left -= dt) < 0) {
      a.state = a.state === 'walk' ? 'look' : 'walk';
      a.left = a.state === 'walk' ? 14 + motion() * 14 : 5 + motion() * 6;
      a.turnTo = a.dir + (motion() - 0.5) * 1.6;
    }
    a.speed += ((a.state === 'walk' ? walk : 0) - a.speed) * Math.min(1, dt);
    if (a.speed > 0.03) {
      const reach = room + 3, x = a.x + Math.cos(a.dir) * reach, z = a.z - Math.sin(a.dir) * reach;
      // a narrow bar of land may lie before the place it looks at
      const bar = !!a.species.swims && land.footing(a.x + Math.cos(a.dir) * 3, a.z - Math.sin(a.dir) * 3) > Math.max(a.species.lowest, land.footing(a.x, a.z));
      const shut = bar || this.unfit(x, z, a.species) || (a.species.swims && land.nameAt(x, z) !== kind.home) || (!a.species.swims && Math.abs(land.ground(x, z) - land.ground(a.x, a.z)) > 3) || Math.hypot(x - b.x, z - b.z) < 5 || this.landmarks.covers(x, z, undefined, room * 0.7) || !this.free(x, z, room * 0.6);
      if (shut) a.turnTo = a.dir + 1.2;
      a.dir = turn(a.dir, a.turnTo, Math.min(1, dt * 0.35));
      if (a.trail) this.wind(a, dt); // winding on, or it could not turn away
      else if (!shut) {
        a.x += Math.cos(a.dir) * a.speed * dt;
        a.z -= Math.sin(a.dir) * a.speed * dt;
      }
      a.stride += dt * a.speed * (1.6 / Math.sqrt(room));
    }
    this.keepOff(a.x, a.z, room, top, b, dt);
    if (a.trail && d < a.species.long! + 10) for (let i = 8; i < a.trail.length - 8; i += 4) this.keepOff(a.trail[i].x, a.trail[i].z, 1.6, 3, b, dt);
  }

  /**
   * The griffin: rests, lifts its head as the balloon comes near, takes off, circles around it a time or two, and glides
   * home. It steers clear of the balloon and never pushes it.
   */
  private stepSoaring(a: Animal, kind: GiantKind, b: Balloon, dt: number): void {
    const { land, motion } = this, { soars, run } = a.species, { round, high } = soars!, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), sits = land.surface(a.homeX, a.homeZ);
    const home = Math.hypot(a.homeX - a.x, a.homeZ - a.z), parked = Math.hypot(b.vx, b.vz) < 0.5, taken = Math.hypot(b.x - a.homeX, b.z - a.homeZ) < 42 && b.y < sits + 34;
    if (!a.tour) {
      a.speed = 0;
      a.left -= dt;
      const near = d < kind.wakes;
      if (a.state !== 'look' && near) Object.assign(a, { state: 'look', left: Math.max(a.left, SOAR.watch) });
      else if (!near && d > kind.wakes * 1.3) a.state = 'graze';
      if (a.state !== 'look' || !near || (a.left > 0 && (d > SOAR.shy || parked))) return;
      Object.assign(a, { state: 'run', left: motion() < 0.5 ? -1 : 1, tour: { y: land.surface(a.x, a.z), around: (1 + motion()) * TAU, home: false } });
    }
    const t = a.tour!, side = a.left < 0 ? -1 : 1, was = Math.atan2(-dz, dx);
    // it leaves its circle where the way home does not lead across the balloon
    const across = Math.cos(Math.atan2(a.z - a.homeZ, a.homeX - a.x) - was) > 0.3 && t.around > -TAU;
    if (!t.home && ((t.around < 0 && !across) || d > SOAR.far || home > SOAR.far)) t.home = true;
    const landing = t.home && !taken && home < 45, ground = land.surface(a.x, a.z), ahead = land.surface(a.x + 30 * Math.cos(a.dir), a.z - 30 * Math.sin(a.dir));
    // around the balloon it flies in the same moving air; -z is to the left
    const carry = t.home && !taken ? 0 : smooth(3.5 * round, 1.5 * round, d);
    let want: number, goal: number;
    if (t.home && !taken) {
      want = Math.atan2(a.z - a.homeZ, a.homeX - a.x);
      goal = sits + 0.32 * home;
    } else {
      want = was + side * (Math.PI / 2 + clamp(((round - d) / round) * 1.5, -1.45, 1.3));
      goal = b.y + high + 4 * Math.sin(t.around * 1.5);
    }
    if (!landing) goal = Math.max(goal, ground + 9, ahead + 9);
    const speed = landing ? clamp(0.55 * home, 2.5, run) : run;
    a.speed += (speed - a.speed) * Math.min(1, dt * (landing ? 2 : 1.1));
    a.dir = turn(a.dir, want, Math.min(1, dt * (landing ? 3 : 1.5)));
    if (landing) { // straight in, so that it cannot miss its ledge
      const k = Math.min(1, (a.speed * dt) / Math.max(home, 0.01));
      a.x += (a.homeX - a.x) * k;
      a.z += (a.homeZ - a.z) * k;
    } else {
      a.x += (Math.cos(a.dir) * a.speed + carry * b.vx) * dt;
      a.z += (-Math.sin(a.dir) * a.speed + carry * b.vz) * dt;
      const nx = a.x - b.x, nz = a.z - b.z, n = Math.hypot(nx, nz), least = 0.6 * round;
      if (n < least) { // give way
        const push = Math.min(least - n, 12 * dt) / Math.max(n, 0.01);
        a.x += nx * push;
        a.z += nz * push;
      }
    }
    if (!t.home) t.around -= Math.abs(turn(was, Math.atan2(a.z - b.z, b.x - a.x), 1) - was);
    const rise = clamp((goal - t.y) * 1.2, landing ? -9 : -4, SOAR.climb);
    t.y = Math.max(t.y + rise * dt, land.surface(a.x, a.z) + (landing ? 0 : Math.min(3, 0.3 * home)));
    a.up = t.y - land.surface(a.x, a.z);
    a.stride += dt * (rise > 0.4 ? 5.5 : 3.2);
    if (!landing || home > 0.4 || a.up > 0.3) return;
    Object.assign(a, { x: a.homeX, z: a.homeZ, up: 0, speed: 0, state: 'graze', left: SOAR.rest, tour: undefined });
  }

  /** Moves a long body on along its winding path. */
  private wind(a: Animal, dt: number): void {
    const step = a.speed * dt, dir = a.dir + swing(a.gone!), before = Math.floor(a.gone! / TRAIL);
    a.x += Math.cos(dir) * step;
    a.z -= Math.sin(dir) * step;
    a.gone! += step;
    if (Math.floor(a.gone! / TRAIL) === before) return;
    a.trail!.pop();
    a.trail!.unshift({ x: a.x, y: this.land.ground(a.x, a.z), z: a.z });
  }

  /** Pushes the balloon gently out of a round body. */
  private keepOff(x: number, z: number, room: number, top: number, b: Balloon, dt: number): void {
    const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz);
    if (d > room + 4.2) return;
    const high = this.land.surface(x, z) + top, near = room + 1.2 + 3 * clamp((high - b.y - 3) / 4, 0, 1); // the envelope is wider than the basket
    if (d >= near || b.y >= high) return;
    const k = Math.min(near - d, 2.5 * dt), nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, into = Math.min(0, b.vx * nx + b.vz * nz);
    b.x += nx * k;
    b.z += nz * k;
    b.vx -= nx * into;
    b.vz -= nz * into;
  }

  private free(x: number, z: number, room: number): boolean {
    const S = CFG.world.chunk;
    return cellsWithin(x, z, room, S).every(([i, j]) => this.plants.solidsOf(i, j).every((q) => Math.hypot(q.x - x, q.z - z) > q.r + room));
  }

  /** Remembers where everyone is, before the next step moves them. */
  mark(): void {
    for (const h of this.herds) for (const a of h.all) {
      a.px = a.x;
      a.pz = a.z;
      a.pdir = a.dir;
      a.pup = a.up;
    }
  }

  /** Birds that burst up, fly off and come down where there is room. False while this one is on the ground. */
  private stepFlight(a: Animal, herd: Herd, b: Balloon, dt: number): boolean {
    const { land, motion } = this, { flies, run } = a.species, { high, shy, below, flock, beats = 20, speed = run } = flies!, dx = a.x - b.x, dz = a.z - b.z;
    if (a.left < 1 || a.state !== 'run') if (Math.hypot(dx, dz) < shy && b.y - land.surface(a.x, a.z) < below) {
      a.state = 'run';
      a.left = 5 + motion() * 2.5;
      a.turnTo = Math.atan2(-dz, dx) + (motion() - 0.5) * 0.8;
      if (flock) for (const o of herd.all) if (!o.air || o.up === 0) Object.assign(o, { air: undefined, state: 'run', left: a.left + motion(), turnTo: a.turnTo + (motion() - 0.5) * 0.25 });
    }
    if (a.state !== 'run') return false;
    a.left -= dt;
    // once it has begun to sink it goes on, but over water or among trunks it flies a little farther
    const sinks = a.left < 0 && (a.up < high - 1 || !this.blocked(a.x, a.z, a.species));
    // a water bird that has found no water ahead turns back to its own
    if (!sinks && a.left < -4 && a.species.swims) a.turnTo = Math.atan2(a.z - a.homeZ, a.homeX - a.x);
    a.up = sinks ? Math.max(0, a.up - 5 * dt) : Math.min(Math.max(high, a.up), a.up + 7 * dt);
    a.speed += ((sinks ? 1.5 : speed) - a.speed) * Math.min(1, dt * 2.5);
    a.dir = turn(a.dir, a.turnTo, Math.min(1, dt * 4));
    const x = a.x + Math.cos(a.dir) * a.speed * dt, z = a.z - Math.sin(a.dir) * a.speed * dt;
    if (!sinks || !this.blocked(x, z, a.species)) {
      a.x = x;
      a.z = z;
    }
    a.stride += dt * beats;
    if (sinks && a.up === 0) Object.assign(a, { state: 'look', left: 3 + motion() * 3, speed: 0 });
    return true;
  }

  /** Whether the balloon is too close and too low for it. One that hides waits until it is a little farther away. */
  private scared(a: Animal, b: Balloon, { shy, below }: { shy: number; below: number }): boolean {
    return Math.hypot(a.x - b.x, a.z - b.z) < (a.up < 0 ? shy * 1.4 : shy) && b.y - this.land.surface(a.x, a.z) < below;
  }

  /** Runs home and dives into its burrow, and comes out once the balloon has gone. False while it has no need to. */
  private stepBurrow(a: Animal, herd: Herd, b: Balloon, dt: number): boolean {
    const { x, z } = a.hole!, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
    if (this.scared(a, b, a.species.digs!)) {
      a.outing = undefined;
      if (a.state !== 'run') a.stride = 0;
      a.state = 'run';
      a.left = 3 + this.motion() * 5;
    } else if (a.state === 'run' && (a.left -= dt) < 0) {
      a.up = Math.min(0, a.up + dt); // it peeps out first
      if (a.up === 0) Object.assign(a, { state: 'look', left: 4 + this.motion() * 5, speed: 0 });
      return true;
    }
    if (a.state !== 'run') { // grazes close to home
      if (this.outings.step(a, herd, dt)) return true;
      if (d > 6 && a.state === 'walk') a.turnTo = Math.atan2(-dz, dx);
      return false;
    }
    if (d < 0.3) {
      a.speed = 0;
      a.up = Math.max(-1, a.up - 2.5 * dt);
      return true;
    }
    this.headFor(a, dx, dz, a.species.run, dt);
    a.stride += dt * 16;
    return true;
  }

  /** Straight to a place close by, dx and dz away. */
  private headFor(a: Animal, dx: number, dz: number, speed: number, dt: number): void {
    a.speed += (speed - a.speed) * Math.min(1, dt * 5);
    a.dir = turn(a.dir, Math.atan2(-dz, dx), Math.min(1, dt * 10));
    const k = Math.min(1, (a.speed * dt) / Math.hypot(dx, dz));
    a.x += dx * k;
    a.z += dz * k;
  }

  /** Slips into the water and under, comes up once the balloon has gone, and swims back to its place. False while it has no need to. */
  private stepDive(a: Animal, herd: Herd, b: Balloon, dt: number): boolean {
    const { motion } = this;
    if (a.dived !== undefined) a.dived += dt;
    if (this.scared(a, b, a.species.dives!)) {
      if (a.state !== 'run') Object.assign(a, { state: 'run', left: 4 + motion() * 6, outing: undefined });
      a.left = Math.max(a.left, 3);
    }
    if (a.state === 'run') {
      const { x: hx, z: hz } = a.hole && a.up === 0 && this.land.footing(a.x, a.z) > -0.8 ? a.hole : a; // where it is, if that is in the water
      a.left -= dt;
      if (Math.hypot(hx - a.x, hz - a.z) > 0.3) {
        this.headFor(a, hx - a.x, hz - a.z, a.species.run, dt);
        a.stride += dt * 14;
      } else if (a.left > 0) {
        a.speed = 0;
        if (a.up > -1) this.outings.rise(a, true, dt);
      } else {
        this.outings.rise(a, false, dt);
        if (a.up < 0) return true;
        Object.assign(a, { state: 'walk', left: 3 + motion() * 4 });
        this.outings.comeBack(a);
      }
      return true;
    }
    if (this.outings.step(a, herd, dt)) return true;
    const dx = a.homeX - a.x, dz = a.homeZ - a.z;
    if (Math.hypot(dx, dz) > (a.hole ? 4 : 12) && a.state === 'walk') a.turnTo = Math.atan2(-dz, dx);
    return false;
  }

  private stepAnimal(a: Animal, herd: Herd, b: Balloon, dt: number): void {
    const { land, motion } = this, { pen, roam } = herd, still = roam && herd.all[0].species.travels!.still, dx = a.x - b.x, dz = a.z - b.z;
    const { bold, room, top = 1 } = a.species, flees = bold ? 'walk' : 'run';
    if (Math.hypot(dx, dz) < (bold ? 6 : 16) && b.y - land.surface(a.x, a.z) < 9) {
      if (a.state !== 'run' && (a.state !== flees || a.left < 0.5)) {
        a.state = flees;
        a.turnTo = Math.atan2(-dz, dx) + (motion() - 0.5);
      }
      a.left = 2.5;
    }
    if (room) this.keepOff(a.x, a.z, room, top, b, dt);
    const way = roam && a.state !== 'run' ? this.travels.guide(a, herd) : null;
    if (way) {
      a.state = way.speed > 0.1 ? 'walk' : 'look';
      a.left = 0.6; // then it grazes
      if ((a.aside = Math.max(0, (a.aside ?? 0) - dt)) === 0) {
        // what it went around may still be there
        if (a.turnTo !== way.dir && a.side && this.blocked(a.x + Math.cos(way.dir) * 4, a.z - Math.sin(way.dir) * 4, a.species)) a.aside = 0.5;
        else Object.assign(a, { turnTo: way.dir, side: undefined });
      }
    } else if ((a.left -= dt) >= 0) {
      // a gallop, not a flight from the balloon
      if (roam && a.state === 'run' && a.species.gallops && Math.hypot(dx, dz) > 40) a.turnTo = this.travels.along(a, herd);
    } else if (a.hears) {
      Object.assign(a, { hears: undefined, state: 'look', left: looking(motion) });
    } else {
      a.state = a.state === 'graze' && !still ? (motion() < 0.5 ? 'look' : 'walk') : 'graze';
      a.left = a.state === 'graze' ? 5 + motion() * 7 : 2 + motion() * 3;
      a.turnTo = (roam && this.travels.back(a, herd)) ?? a.dir + (motion() - 0.5) * 2.6;
    }
    const goal = way ? way.speed : a.state === 'run' ? a.species.run : a.state === 'walk' ? a.species.walk : 0;
    a.speed += (goal - a.speed) * Math.min(1, dt * 3);
    if (a.speed <= 0.05) return;

    const ax = a.x + Math.cos(a.dir) * 4, az = a.z - Math.sin(a.dir) * 4;
    if (pen) {
      if (Math.hypot(ax - pen.x, az - pen.z) > pen.r + 1) a.turnTo = Math.atan2(a.z - pen.z, pen.x - a.x);
    } else if ((this.steps % SELDOM === 0 || Math.hypot(dx, dz) < CLOSE) && this.blocked(ax, az, a.species)) {
      if (way) this.goAround(a);
      else a.turnTo = a.dir + 1.3;
    }
    a.dir = turn(a.dir, a.turnTo, Math.min(1, dt * 2.6));
    const [sx, sz] = roam && a.state !== 'run' ? this.travels.apart(a, herd) : [0, 0];
    const nx = a.x + (Math.cos(a.dir) * a.speed + sx) * dt, nz = a.z + (sz - Math.sin(a.dir) * a.speed) * dt;
    if (pen ? Math.hypot(nx - pen.x, nz - pen.z) < pen.r : a.species.swims ? !this.unfit(nx, nz, a.species) : land.footing(nx, nz) > a.species.lowest - 0.4) {
      a.x = nx;
      a.z = nz;
    }
    a.stride += (dt * (3 + a.speed * 1.7)) / Math.max(1, room ?? 1); // large ones take slow steps
  }

  /** Finds a way past what is in front of it, and keeps to it for a moment. It tries the side it went to last first. */
  private goAround(a: Animal): void {
    const side = a.side ?? (this.motion() < 0.5 ? 1 : -1);
    for (const k of [0.6, 1.2, -0.6, -1.2, 1.9, -1.9, Math.PI]) {
      const dir = a.dir + k * side;
      if (k !== Math.PI && this.blocked(a.x + Math.cos(dir) * 4, a.z - Math.sin(dir) * 4, a.species)) continue;
      Object.assign(a, { turnTo: dir, side: k < 0 ? -side : side, aside: 0.7 });
      return;
    }
  }

  /** Too deep for what walks, too shallow for what swims. */
  private unfit(x: number, z: number, { lowest, swims }: Species): boolean {
    const h = this.land.footing(x, z);
    return swims ? h > lowest : h < lowest;
  }

  /** By water, land, landmarks or lodges. */
  private shut(x: number, z: number, species: Species): boolean {
    return this.unfit(x, z, species) || !!this.land.falls.before(x, this.land.ground(x, z), z, 3)
      || this.landmarks.covers(x, z, undefined, 1) || this.atLodge(x, z);
  }

  private atLodge(x: number, z: number): boolean {
    return this.lodges.some((l) => Math.hypot(l.x - x, l.z - z) < LODGES.room + 1);
  }

  private blocked(x: number, z: number, species: Species): boolean {
    if (this.shut(x, z, species)) return true;
    const S = CFG.world.chunk;
    return this.plants.solidsOf(Math.floor(x / S), Math.floor(z / S)).some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 0.8) ** 2);
  }
}
