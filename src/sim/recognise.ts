import { CFG } from '../config';
import { SPECIES } from '../data/animals';
import { FISH as SCHOOLING } from '../data/fish';
import { landmarkKind, type LandmarkId } from '../data/landmarks';
import { SIGHTS } from '../data/nightSky';
import { BODIES, DISGUISED, rarityOf, RATING, YOUNG, type SkyId, type Subject, VILLAGE_ID } from '../data/photos';
import { FISHERS } from '../data/shores';
import { AIR_BIRDS, BUTTERFLIES, JAYS, OWLS, RAVENS, SKYLARKS, STORKS, type TreeBirds } from '../data/smallLife';
import type { Animal, Herd } from './animals';
import { nightAt } from './aurora';
import { along, inAir, leaps, swimmer, type Swimmer } from './fish';
import { heightOf, toWorld, type Landmark } from './landmarks';
import { dayLife, daylightAt, dryness, nightLife } from './daylight';
import { clamp, fade, mix, nearest } from './math';
import { direction } from './nightSky';
import { fisherHeight, fishing, type Flight } from './shores';
import { aside, toFirst, type Point } from './sight';
import type { Simulation } from './simulation';
import { ravens, skylark, skylarkFields, storkNests, storks, treeBird, type Party } from './smallBirds';
import { skyWay } from './sun';

/** How a photo is taken. */
export interface Shot {
  eye: Point;
  /** The way it looks, radians; down is above 0. */
  yaw: number;
  pitch: number;
  zoom: number;
  /** Half its field of view from top to bottom, as a slope. */
  half: number;
  /** Where the haze begins and where it hides everything, metres. */
  fog: { near: number; far: number };
  /** How clearly the stars and the moon show, 0 to 1. */
  stars: number;
  moon: number;
  /** Strength of the northern lights as drawn. */
  lights: number;
  /** Set when the player asks for less motion: no fish jumps then. */
  calm?: boolean;
}

const WIDE = CFG.camera.width / CFG.camera.height;
/** Fish show through the water only from above: the least slope to look down on them, and how far away the giant ones are drawn. */
const FISH = { slope: 0.3, far: 480 };

interface Seen { subject: Subject; fills: number; score: number }
/** Parts of something, each a place and how much of it that stands for. */
type Parts = (Point & { share: number })[];

/** A place in the picture, -1 to 1 from left to right and from bottom to top, or null behind the camera. */
type Eye = (way: Point) => { x: number; y: number } | null;

function lens({ yaw, pitch, half }: Shot): Eye {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return ({ x, y, z }) => {
    const ahead = -sy * cp * x - sp * y - cy * cp * z, right = cy * x - sy * z, up = -sy * sp * x + cp * y - cy * sp * z;
    return ahead <= 0.01 ? null : { x: right / ahead / half / WIDE, y: up / ahead / half };
  };
}

/** What is in a photo, the most striking first. Works from the simulation alone, at the moment the shutter is pressed. */
export function recognise(sim: Simulation, shot: Shot): Subject[] {
  const eye = lens(shot), best = new Map<string, Seen>();
  for (const s of [...animals(sim, shot, eye), ...airBirds(sim, shot, eye), ...fishers(sim, shot, eye), ...smallBirds(sim, shot, eye), ...starlings(sim, shot, eye), ...fish(sim, shot, eye), ...landmarks(sim, shot, eye), ...villages(sim, shot, eye), ...sky(sim, shot, eye)]) {
    const key = `${s.subject.kind} ${s.subject.id} ${s.subject.place ?? ''}`, old = best.get(key), { stars = 0 } = s.subject, was = old?.subject.stars ?? 0;
    if (!old || stars > was || (stars === was && s.score > old.score)) best.set(key, s);
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, RATING.most).map((s) => s.subject);
}

const hazy = ({ fog }: Shot, d: number) => clamp((d - fog.near) / (fog.far - fog.near), 0, 1) > RATING.haze;
/** How much of the picture something this long and high fills. */
const filled = ({ half }: Shot, long: number, high: number, d: number) => Math.max(high, long / WIDE) / (2 * half * d);

/** The share of it that is in the picture and in full view, and how far that is from the middle, 0 to 1. */
function look(sim: Simulation, { eye: from }: Shot, eye: Eye, parts: Parts, room: number, but?: string): { seen: number; off: number } {
  let seen = 0, x = 0, y = 0, all = 0;
  for (const p of parts) {
    all += p.share;
    const way = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z }, at = eye(way);
    if (!at || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) continue;
    const d = Math.hypot(way.x, way.y, way.z), first = toFirst(sim, from, { x: way.x / d, y: way.y / d, z: way.z / d }, d, but);
    if (first !== null && first < d - room) continue;
    seen += p.share;
    x += at.x * p.share;
    y += at.y * p.share;
  }
  return seen ? { seen: seen / all, off: Math.min(1, Math.hypot(x, y) / seen) } : { seen: 0, off: 1 };
}

const isSeen = (seen: number, fills: number) => seen > 0 && (seen >= RATING.least || seen * fills >= RATING.fillsStill);

function starsOf(fills: number, seen: number, special: boolean, far: boolean): number {
  const [, two, three] = RATING.fills, size = fills >= three ? 3 : fills >= two ? 2 : 1;
  return clamp(size - (seen < RATING.whole ? 1 : 0) + (special ? 1 : 0), 1, far ? 2 : 3);
}
const scoreOf = (stars: number, off: number, rare: boolean, animal: boolean) =>
  stars + (1 - off) * RATING.striking.middle + (rare ? RATING.striking.rare : 0) + (animal ? RATING.striking.animal : 0);

/** The body of an animal in a few places. */
function bodyOf({ land }: Simulation, a: Animal, long: number, high: number): Parts {
  const { swims, deep, dives } = a.species;
  if (a.trail) return a.trail.filter((_, i) => i % 14 === 4).map((p) => ({ x: p.x, y: p.y + high * 0.4, z: p.z, share: 1 }));
  const foot = (swims || dives ? land.surface(a.x, a.z) : land.ground(a.x, a.z)) + Math.max(0, a.up);
  return [-0.35, 0, 0.35].flatMap((k) => (deep ? [0.1] : [0.35 * high, 0.8 * high]).map((up) => ({ x: a.x + Math.cos(a.dir) * k * long, y: foot + up, z: a.z - Math.sin(a.dir) * k * long, share: 1 })));
}

/** Running, flying up, or diving. */
function moment({ up, state, speed, species, dived }: Animal, giant: boolean): boolean {
  const M = RATING.moment;
  return up > M.up || (!giant && state === 'run' && speed > M.runs * species.run) || (dived !== undefined && dived < M.dived);
}

function* animals(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { giants, vanish, shows } = CFG.animals, b = sim.balloon;
  for (const all of [sim.wildlife.herds, sim.folk.herds()]) for (const h of all) {
    const [first] = h.all, ends = h.giant ? giants.vanish : Math.min(vanish, shows * shot.zoom);
    if (Math.hypot(first.x - b.x, first.z - b.z) > 0.95 * ends) continue;
    const met = h.all.flatMap((a) => meet(sim, shot, eye, h, a));
    for (const { a, fills, seen, off } of met) {
      const family = met.some((o) => YOUNG.includes(o.a.id) !== YOUNG.includes(a.id) && Math.hypot(o.a.x - a.x, o.a.z - a.z) < RATING.moment.young);
      const stars = starsOf(fills, seen, family || moment(a, !!h.giant), !!h.giant && Math.hypot(a.x - shot.eye.x, a.z - shot.eye.z) > RATING.close);
      yield { subject: { kind: 'animal', id: a.id, stars }, fills, score: scoreOf(stars, off, rarityOf({ kind: 'animal', id: a.id }) !== 'common', true) };
    }
  }
}

/** One animal, if it can be recognised. */
function meet(sim: Simulation, shot: Shot, eye: Eye, { giant }: Herd, a: Animal): { a: Animal; fills: number; seen: number; off: number }[] {
  const { eye: from } = shot, { species: s } = a, d = Math.hypot(a.x - from.x, a.z - from.z), high = sim.land.surface(a.x, a.z) + Math.max(0, a.up) - from.y, all = Math.max(1, Math.hypot(d, high));
  if (a.up < -0.25 || hazy(shot, all) || (giant && a.state === 'graze' && DISGUISED.includes(s.body))) return [];
  if (s.deep && (d > FISH.far || -high < FISH.slope * d)) return [];
  const [long, tall] = BODIES[s.body], fills = filled(shot, long * SPECIES[a.id].size, tall * SPECIES[a.id].size, all);
  if (fills < RATING.fills[0]) return [];
  const { seen, off } = look(sim, shot, eye, bodyOf(sim, a, long * a.size, tall * a.size), 1);
  return isSeen(seen, fills) ? [{ a, fills, seen, off }] : [];
}

/** Birds that show the wind and rising air. They are always up there, so that is no special moment. */
function* airBirds(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  for (const { birds } of sim.airBirds.groups) for (const a of birds) if (a.size >= 0.4) yield* bird(sim, shot, eye, a, false);
}

/** Fishing eagles, as many and as large as they are drawn. A catch in the claws, or the stoop for one, is a special moment. */
function* fishers(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const b = sim.balloon, out = dayLife(daylightAt(sim.hour), sim.weather.wet), at: Flight = { x: 0, z: 0, up: 0, low: 0, fish: 0, since: 0 }, next = { ...at };
  if (out <= 0.02) return;
  for (const e of nearest(sim.shores.eagles(b.x, b.z, FISHERS.far), b, FISHERS.most)) {
    fishing(e, sim.time, at);
    fishing(e, sim.time + 0.2, next);
    const y = fisherHeight(sim.land, e, at), [x, z] = aside(at.x, y, at.z, b), size = FISHERS.size * out * fade(Math.hypot(x - b.x, z - b.z), FISHERS.far);
    yield* bird(sim, shot, eye, { id: 'fishingEagle', x, y, z, dir: Math.atan2(at.z - next.z, next.x - at.x), size }, at.fish > 0.02 || at.low > 0.5);
  }
}

/** Storks at their nests, ravens, skylarks, jays and owls, as large as they are drawn. */
function* smallBirds(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const b = sim.balloon, light = daylightAt(sim.hour), day = dayLife(light, sim.weather.wet), night = nightLife(light), calm = !!shot.calm;
  const one = (id: keyof typeof AIR_BIRDS | 'stork', at: Point & { size: number }, dir: number) => at.size < 0.02 ? [] : bird(sim, shot, eye, { id, x: at.x, y: at.y, z: at.z, dir, size: at.size }, false);
  const nestFar = STORKS.far * shot.zoom, wallFar = RAVENS.far * shot.zoom;
  for (const l of storkNests(sim, b, Math.min(shot.fog.far, nestFar))) {
    const { sits, glides } = storks(sim, l, nestFar, day);
    yield* one('stork', sits, l.turn);
    if (day >= 0.02) yield* one('stork', glides, -glides.a - Math.PI / 2);
  }
  if (day > 0.01) {
    for (const l of sim.landmarks.around(b.x, b.z, Math.min(shot.fog.far, wallFar))) {
      if (!landmarkKind(l.kind).ravens) continue;
      const { sits, flies } = ravens(sim, l, wallFar, day);
      yield* one('raven', sits, l.turn);
      yield* one('raven', flies, -flies.a - Math.PI / 2);
    }
    for (const q of skylarkFields(sim, b)) for (let i = 0; i < SKYLARKS.birds; i++) {
      const at = skylark(sim, q, i, day, calm);
      if (at) yield* one('skylark', at, 0);
    }
  }
  const trees: [readonly Party[], TreeBirds, 'jay' | 'owl', number][] = [[sim.treeBirds.jays, JAYS, 'jay', day], [sim.treeBirds.owls, OWLS, 'owl', night]];
  for (const [parties, habit, id, out] of trees) if (out > 0.01) for (const p of parties) for (const q of p.birds) {
    const at = treeBird(q, habit, b, out);
    yield* one(id, at, at.dir);
  }
}

/** So many birds of the cloud stand for it. */
const FLOCK = 60;

/** The cloud of starlings is one thing: rated by its own size, and like landmarks it gets the third star only from close by. */
function* starlings(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { starlings: cloud } = sim, n = cloud.count(!!shot.calm), { eye: from } = shot;
  if (!n) return;
  const parts = Array.from({ length: FLOCK }, (_, i) => ({ ...cloud.bird(Math.floor((i * n) / FLOCK), { x: 0, y: 0, z: 0 }), share: 1 }));
  const span = (of: (p: Point) => number) => Math.max(...parts.map(of)) - Math.min(...parts.map(of));
  const d = Math.max(1, Math.hypot(cloud.x - from.x, cloud.y - from.y, cloud.z - from.z)), fills = filled(shot, Math.max(span((p) => p.x), span((p) => p.z)), span((p) => p.y), d);
  if (fills < RATING.fills[0] || hazy(shot, d)) return;
  const { seen, off } = look(sim, shot, eye, parts, 1);
  if (!isSeen(seen, fills)) return;
  const stars = starsOf(fills, seen, false, d > RATING.close);
  yield { subject: { kind: 'animal', id: 'starling', stars }, fills, score: scoreOf(stars, off, false, true) };
}

/** One bird in the air or on its perch, if it can be recognised. */
function* bird(sim: Simulation, shot: Shot, eye: Eye, a: Point & { id: keyof typeof AIR_BIRDS | 'stork'; dir: number; size: number }, special: boolean): Generator<Seen> {
  // the stork is a species of the herds, and its size is that of its body there
  const { eye: from } = shot, [long, high] = a.id === 'stork' ? BODIES.stork : [AIR_BIRDS[a.id].long, AIR_BIRDS[a.id].high], l = long * a.size, h = high * a.size, d = Math.max(1, Math.hypot(a.x - from.x, a.y - from.y, a.z - from.z)), fills = filled(shot, l, h, d);
  if (fills < RATING.fills[0] || hazy(shot, d)) return;
  const c = Math.cos(a.dir), s = -Math.sin(a.dir), { seen, off } = look(sim, shot, eye, [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].map(([on, side]) => ({ x: a.x + l * (on * c - side * s), y: a.y, z: a.z + l * (on * s + side * c), share: 1 })), 1);
  if (!isSeen(seen, fills)) return;
  const stars = starsOf(fills, seen, special, false);
  yield { subject: { kind: 'animal', id: a.id, stars }, fills, score: scoreOf(stars, off, rarityOf({ kind: 'animal', id: a.id }) !== 'common', true) };
}

/** The fish of the schools, rated one by one like the animals of a herd. One that jumps is a special moment. */
function* fish(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { eye: from } = shot, b = sim.balloon, one: Swimmer = { x: 0, y: 0, z: 0, dir: 0, long: 0, hurry: 0 };
  const [, farthest] = SCHOOLING.far;
  if (b.y >= farthest) return;
  for (const s of sim.fishes.within(b.x, b.z, farthest)) {
    const { kind } = s, far = SCHOOLING.far[kind.long > 1.8 ? 1 : 0];
    const at = along(s, sim.time, 0, { x: 0, z: 0, dir: 0 });
    if (Math.hypot(at.x - b.x, at.z - b.z, b.y - s.water) > 0.85 * (far + s.a)) continue;
    const [long, high] = BODIES.fish, id = kind.fish, rare = rarityOf({ kind: 'animal', id }) !== 'common';
    function* rate(p: Point & { dir: number }, size: number, jumps: boolean): Generator<Seen> {
      const d = Math.max(1, Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z)), fills = filled(shot, long * size, high * size, d);
      if (fills < RATING.fills[0] || hazy(shot, d)) return;
      // Under water it is seen where the line of sight goes through the surface.
      const down = from.y - p.y, k = p.y < s.water ? (from.y - s.water) / down : 1;
      if (p.y < s.water && down < FISH.slope * Math.hypot(p.x - from.x, p.z - from.z)) return;
      const parts = [-0.35, 0, 0.35].map((on) => {
        const x = p.x + Math.cos(p.dir) * on * long * size, z = p.z - Math.sin(p.dir) * on * long * size;
        return { x: from.x + (x - from.x) * k, y: Math.max(p.y, s.water + 0.1), z: from.z + (z - from.z) * k, share: 1 };
      });
      const { seen, off } = look(sim, shot, eye, parts, 1);
      if (!isSeen(seen, fills)) return;
      const stars = starsOf(fills, seen, jumps, false);
      yield { subject: { kind: 'animal', id, stars }, fills, score: scoreOf(stars, off, rare, true) };
    }
    for (let i = 0; i < s.many; i++) {
      const f = swimmer(s, i, sim.time, shot.calm ? 0 : sim.time, b, one);
      yield* rate(f, f.long, false);
    }
    for (const leap of shot.calm ? [] : leaps(s, sim.time, sim.hour, dryness(sim.weather.wet))) {
      const up = inAir(leap, s.water);
      if (up) yield* rate({ ...up, dir: leap.dir }, kind.long, true);
    }
  }
}

interface Shape { long: number; high: number; parts: readonly (readonly [x: number, y: number, z: number, share: number])[] }
const shapes = new Map<LandmarkId, Shape>();

/** Size of a landmark above its foot, and the places that stand for its largest parts. */
export function shapeOf(id: LandmarkId): Shape {
  const old = shapes.get(id);
  if (old) return old;
  const { blocks, crowns = [], sails, flags = [], chalk, butterflies, radius } = landmarkKind(id);
  const big = [
    ...blocks.filter((b) => !b.thin && b.top > 0.2).map((b) => ({ ...b, y: Math.max(0, b.y), wide: Math.max(...b.half), turned: b.turn ?? 0, alongX: b.half[0] >= b.half[1] })),
    ...crowns.map((c) => ({ x: c.x, z: c.z, y: Math.max(0, c.y - c.tall), top: c.y + c.tall, wide: c.wide, turned: 0, alongX: true, lean: undefined })),
  ].map((b) => ({ ...b, area: 2 * b.wide * (b.top - b.y) })).sort((p, q) => q.area - p.area);
  const parts: [number, number, number, number][] = big.slice(0, 8).flatMap((b) => [-0.6, 0, 0.6].map((k): [number, number, number, number] => {
    const u = b.alongX ? k * b.wide : 0, v = b.alongX ? 0 : k * b.wide, c = Math.cos(b.turned), s = Math.sin(b.turned), up = 0.5 + 0.55 * k;
    return [b.x + u * c + v * s + (b.lean?.[0] ?? 0) * up, mix(b.y, b.top, up), b.z - u * s + v * c + (b.lean?.[1] ?? 0) * up, b.area];
  }));
  const reach = [...big.map((b) => Math.hypot(b.x, b.z) + b.wide), ...flags.map((f) => Math.hypot(f.x, f.z))];
  let long = 2 * Math.max(0, ...reach), high = Math.max(heightOf(id), sails ? sails.y + sails.length : 0, ...flags.map((f) => f.from));
  if (chalk) { // lies on a slope, x across and z down
    const all = chalk.flat();
    long = Math.max(...all.map((p) => p[0])) - Math.min(...all.map((p) => p[0]));
    high = 0.4 * (Math.max(...all.map((p) => p[1])) - Math.min(...all.map((p) => p[1])));
    parts.push(...all.filter((_, i) => i % 4 === 0).map(([x, up]): [number, number, number, number] => [x, 0, -up, 1]));
  } else if (butterflies) {
    long = 2 * BUTTERFLIES.spread;
    high = 6;
    parts.push(...[[1, 0], [0, 1], [-1, 0], [0, -1], [0, 0]].map(([x, z]): [number, number, number, number] => [x * 0.6 * BUTTERFLIES.spread, 3, z * 0.6 * BUTTERFLIES.spread, 1]));
  }
  const shape = { long: Math.min(long, 2 * radius + 20), high, parts };
  shapes.set(id, shape);
  return shape;
}

function* landmarks(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { eye: from } = shot;
  for (const l of sim.landmarks.around(from.x, from.z, Math.min(shot.fog.far, CFG.world.view))) {
    const kind = landmarkKind(l.kind), { long, high } = shapeOf(l.kind), flat = Math.hypot(l.x - from.x, l.z - from.z), d = Math.max(1, Math.hypot(flat, l.y + high / 2 - from.y)), fills = filled(shot, long * l.stretch, high, d);
    if (fills < RATING.fills[0] || hazy(shot, d)) continue;
    if (kind.butterflies && (flat > 0.7 * BUTTERFLIES.far * shot.zoom || dayLife(daylightAt(sim.hour), sim.weather.wet) < 0.3)) continue;
    const { seen, off } = look(sim, shot, eye, partsOf(sim, l), 2, l.id);
    if (!isSeen(seen, fills)) continue;
    const stars = starsOf(fills, seen, false, flat - (long * l.stretch) / 2 > RATING.close);
    yield { subject: { kind: 'landmark', id: l.kind, stars, place: l.id }, fills, score: scoreOf(stars, off, kind.rarity !== 'common', false) };
  }
}

/** A village is one thing, however many of its houses are in the picture. */
function* villages(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { eye: from } = shot;
  for (const v of sim.villages.around(from.x, from.z, Math.min(shot.fog.far, CFG.world.view))) {
    const { houses } = v.plan, far = Math.max(...houses.map((h) => Math.hypot(h.x, h.z))), flat = Math.hypot(v.x - from.x, v.z - from.z), d = Math.max(1, Math.hypot(flat, v.y + 5 - from.y)), fills = filled(shot, 2 * far, 11, d);
    if (fills < RATING.fills[0] || hazy(shot, d)) continue;
    const { seen, off } = look(sim, shot, eye, houses.flatMap((h) => [4, 8].map((up) => ({ x: v.x + h.x, y: h.y + up, z: v.z + h.z, share: h.half[0] * h.half[1] }))), 2, v.id);
    if (!isSeen(seen, fills)) continue;
    const stars = starsOf(fills, seen, false, flat - far > RATING.close);
    yield { subject: { kind: 'landmark', id: VILLAGE_ID, stars, place: v.id }, fills, score: scoreOf(stars, off, true, false) };
  }
}

/** Never under the ground or the water. */
const partsOf = ({ land }: Simulation, l: Landmark): Parts => shapeOf(l.kind).parts.map(([px, py, pz, share]) => {
  const [x, z] = toWorld(l, px, pz);
  return { x, y: Math.max(l.y + py, land.surface(x, z) + 0.6), z, share };
});

/** Sights of the night sky have a name, but no stars. */
function* sky(sim: Simulation, shot: Shot, eye: Eye): Generator<Seen> {
  const { nightSky: night, time, hour } = sim, S = RATING.sky, { sky: W } = RATING.striking, at: Point = { x: 0, y: 0, z: 0 };
  function* sight(id: SkyId, way: Point, weight: number): Generator<Seen> {
    const p = eye(way);
    if (way.y < 0.03 || !p || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95 || toFirst(sim, shot.eye, way, CFG.world.view) !== null) return;
    yield { subject: { kind: 'sky', id }, fills: 0, score: weight + 0.5 * (1 - Math.min(1, Math.hypot(p.x, p.y))) };
  }
  /** Nobody could tell a constellation from a few of its stars. */
  const whole = ({ x, y, z }: Point, wide: number) => {
    const reach = Math.tan((S.figure * wide * Math.PI) / 180), flat = Math.hypot(x, z);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([side, up]) => { // to its right, its left, above and below
      const p = eye({ x: x + reach * ((-z / flat) * side - (x / flat) * y * up), y: y + reach * flat * up, z: z + reach * ((x / flat) * side - (z / flat) * y * up) });
      return p && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
    });
  };
  if (shot.moon > S.clear) yield* sight('moon', skyWay(hour, at), W.moon);
  if (shot.stars < S.clear) return;
  const comet = night.cometOf(nightAt(time)), streak = night.shootingAt(time);
  if (comet && comet.strength >= S.comet) yield* sight('comet', direction(night.cometCompass(comet, time), comet.height, at), W.comet);
  if (streak) {
    const { from, to, done } = streak, x = mix(from.x, to.x, done), y = mix(from.y, to.y, done), z = mix(from.z, to.z, done), l = Math.hypot(x, y, z);
    yield* sight('shooting', { x: x / l, y: y / l, z: z / l }, W.shooting);
  }
  if (shot.zoom >= S.planet) for (const p of night.planets) yield* sight(p.id, night.wayTo(night.planetAt(p, time), time, at), W.planet);
  for (const s of night.sights) if (shot.zoom >= S.sight * SIGHTS[s.id].zoom && (SIGHTS[s.id].kind !== 'figure' || whole(night.wayTo(s, time, at), SIGHTS[s.id].wide))) yield* sight(s.id, night.wayTo(s, time, at), W.sight);
  // they hang in the north; any part of them in the picture will do
  if (shot.lights > S.aurora) for (const [compass, up] of [[-0.9, 0.2], [-0.45, 0.25], [0, 0.2], [0.45, 0.25], [0.9, 0.2], [-0.4, 0.5], [0.4, 0.5]]) yield* sight('aurora', direction(compass, up, at), W.aurora);
}
