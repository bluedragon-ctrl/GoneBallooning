import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { SPECIES } from '../src/data/animals';
import { LANDMARKS, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { SIGHTS } from '../src/data/nightSky';
import { BODIES, subjectName, YOUNG, type Subject } from '../src/data/photos';
import { buildAnimal } from '../src/render/animals/models';
import { photoCamera, slopeAt } from '../src/render/photo';
import type { Animal } from '../src/sim/animals';
import { heightOf } from '../src/sim/landmarks';
import { nightAt } from '../src/sim/aurora';
import { swimmer } from '../src/sim/fish';
import { recognise, shapeOf, type Shot } from '../src/sim/recognise';
import { fisherHeight, fishing } from '../src/sim/shores';
import { ravens, storks } from '../src/sim/smallBirds';
import { Simulation } from '../src/sim/simulation';
import { skyWay } from '../src/sim/sun';
import { DAY_SECONDS, nextTimeAt } from '../src/sim/time';
import { subjectWords } from '../src/ui/words';

const sim = new Simulation('photos'), b = sim.balloon, fog = { near: 2000, far: 2400 };
/** As close as the camera goes. */
const MOST: number = CFG.camera.zoom.most;

/** Aimed at a place in the world. */
const shotAt = (eye: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, zoom: number, more: Partial<Shot> = {}): Shot => {
  const x = to.x - eye.x, y = to.y - eye.y, z = to.z - eye.z;
  return { eye, yaw: Math.atan2(-x, -z), pitch: -Math.asin(y / Math.hypot(x, y, z)), zoom, half: slopeAt(zoom), fog, stars: 0, moon: 0, lights: 0, ...more };
};

/** One herd alone in the world, seen from this far away and steeply from above, so that nothing stands in the way. */
function meet(ids: string[], away: number, zoom = MOST, change: (all: Animal[]) => void = () => {}, turn = 0): Subject[] {
  sim.wildlife.herds.clear();
  for (let i = 0; ; i++) { // where there is dry open ground
    const x = 100 * i, z = 40, herd = sim.land.footing(x, z) > 2 && sim.plants.solidsOf(Math.floor(x / CFG.world.chunk), Math.floor(z / CFG.world.chunk)).every((s) => Math.hypot(s.x - x, s.z - z) > 25) ? sim.wildlife.add(x, z, ids, () => 0.5) : null;
    if (herd?.all.length !== ids.length) { if (herd) sim.wildlife.herds.delete(herd); continue; }
    change(herd.all);
    const [a] = herd.all, y = sim.land.ground(a.x, a.z) + 0.8, eye = { x: a.x + away * 0.5, y: y + away * 0.866, z: a.z };
    Object.assign(b, eye);
    const shot = shotAt(eye, { x: a.x, y, z: a.z }, zoom);
    return recognise(sim, { ...shot, yaw: shot.yaw + turn }).filter((s) => s.kind === 'animal');
  }
}
const stars = (...a: Parameters<typeof meet>) => meet(...a)[0]?.stars;

test('a fishing eagle is recognised, with a star more when it carries its catch', () => {
  const s = new Simulation('3'), [e] = s.shores.eagles(0, 0, 5000), at = { x: 0, z: 0, up: 0, low: 0, fish: 0, since: 0 };
  const taken = (fish: boolean, away: number) => {
    for (s.time = nextTimeAt(0, 12); ; s.time += 0.5) { // high on its circle, with or without a fish
      fishing(e, s.time, at);
      if (at.low === 0 && (fish ? at.fish > 0.5 : at.fish === 0)) break;
    }
    const to = { x: at.x, y: fisherHeight(s.land, e, at), z: at.z }, eye = { x: to.x, y: to.y + away, z: to.z + 1 };
    Object.assign(s.balloon, eye);
    return recognise(s, shotAt(eye, to, MOST)).find((found) => found.id === 'fishingEagle')?.stars;
  };
  expect(taken(false, 250)).toBe(2);
  expect(taken(true, 250)).toBe(3);
});

test('the small birds that are about are recognised', () => {
  const found = (s: Simulation, at: { x: number; y: number; z: number }) => {
    const eye = { x: at.x, y: at.y + 25, z: at.z + 1 };
    return recognise(s, shotAt(eye, at, MOST)).map((what) => what.id);
  };
  const s = new Simulation('2');
  s.weatherOverride = 'clear';
  s.time = nextTimeAt(0, 12);
  const nest = s.landmarks.around(0, 0, 13000).find((l) => l.kind === 'storkNest')!;
  Object.assign(s.balloon, { x: nest.x, y: nest.y + 60, z: nest.z });
  expect(found(s, storks(s, nest, 700, 1).sits)).toContain('stork');
  const wall = s.landmarks.around(0, 0, 13000).find((l) => landmarkKind(l.kind).ravens)!;
  Object.assign(s.balloon, { x: wall.x, y: wall.y + 120, z: wall.z });
  expect(found(s, ravens(s, wall, 700, 1).flies)).toContain('raven');
  const to = { x: wall.x, y: wall.y + 90, z: wall.z };
  Object.assign(s.balloon, { x: to.x, y: to.y + 40, z: to.z + 50 });
  s.treeBirds.jays.push({ left: 9, birds: [{ from: to, to, t: 9, lasts: 1, dir: 0, own: 0 }] });
  expect(found(s, to)).toContain('jay');
  const cloud = { x: s.balloon.x, y: s.balloon.y + 100, z: s.balloon.z };
  Object.assign(s.starlings, { ...cloud, seen: 1 });
  expect(recognise(s, shotAt({ x: cloud.x, y: cloud.y, z: cloud.z + 150 }, cloud, 1)).map((what) => what.id)).toContain('starling');
});

test('a tree right in front of an animal hides it', () => {
  meet(['bay'], 70);
  const [h] = sim.wildlife.herds, [a] = h.all, S = CFG.world.chunk;
  sim.time = nextTimeAt(0, 12);
  const near = Array.from({ length: 21 }, (_, i) => i - 10), I = Math.floor(a.x / S), J = Math.floor(a.z / S);
  const trees = near.flatMap((i) => near.flatMap((j) => sim.plants.solidsOf(I + i, J + j))).filter((t) => t.kind === 'oak' || t.kind === 'beech' || t.kind === 'lime' || t.kind === 'pine');
  expect(trees.length).toBeGreaterThan(0);
  const [t] = trees, ground = sim.land.ground(t.x, t.z);
  const from = (side: number) => { // close to its trunk, looked at along the ground
    Object.assign(a, { x: t.x - side * 2.5, z: t.z, dir: Math.PI / 2 });
    const eye = { x: t.x + 60, y: ground + 14, z: t.z };
    Object.assign(b, eye);
    return recognise(sim, shotAt(eye, { x: a.x, y: ground + 1.5, z: a.z }, MOST)).find((s) => s.id === 'bay')?.stars ?? 0;
  };
  expect(from(1)).toBeLessThan(from(-3));
});

describe('stars', () => {
  test('follow the size in the picture, and zoom counts', () => {
    expect(meet(['arcticFox'], 52.5)).toEqual([{ kind: 'animal', id: 'arcticFox', stars: 3 }]);
    expect(stars(['arcticFox'], 90)).toBe(2);
    expect(stars(['arcticFox'], 225)).toBe(1);
    expect(stars(['arcticFox'], 375)).toBeUndefined();
    expect(stars(['arcticFox'], 52.5, 3)).toBe(2);
    expect(stars(['arcticFox'], 52.5, 1)).toBeUndefined();
  });

  test('a special moment gives one more, and never more than three', () => {
    const runs = (all: Animal[]) => all.forEach((a) => Object.assign(a, { state: 'run', speed: a.species.run }));
    expect(stars(['bay'], 150)).toBe(2);
    expect(stars(['bay'], 150, MOST, runs)).toBe(3);
    expect(stars(['arcticFox'], 52.5, MOST, runs)).toBe(3);
    expect(stars(['blackcock'], 112.5, MOST, ([a]) => { a.up = 10; })).toBe(2);
    expect(stars(['doe', 'doe'], 150)).toBe(2);
    expect(meet(['doe', 'fawn'], 150).find((s) => s.id === 'doe')?.stars).toBe(3);
  });

  test('what is cut off by the edge loses one, and what is outside is not in the photo', () => {
    const half = Math.atan(slopeAt(MOST) * 1.5) * 2; // looking down this steeply, a turn moves the picture half as far
    expect(stars(['bay'], 52.5, MOST, ([a]) => { a.dir = Math.PI / 2; }, half)).toBe(2);
    expect(stars(['bay'], 52.5, MOST, undefined, 2 * half)).toBeUndefined();
  });

  test('nobody is seen through a hill, in thick haze, or in a burrow', () => {
    expect(stars(['marmot'], 22.5, MOST, ([a]) => { a.up = -1; })).toBeUndefined();
    const [h] = (meet(['bay'], 75), sim.wildlife.herds), [a] = h.all, y = sim.land.ground(a.x, a.z);
    expect(recognise(sim, { ...shotAt({ ...b }, { x: a.x, y: y + 1, z: a.z }, MOST), fog: { near: 10, far: 60 } })).toEqual([]);
    expect(recognise(sim, shotAt({ x: a.x + 60, y: y - 40, z: a.z }, { x: a.x, y: y + 1, z: a.z }, MOST)).filter((s) => s.kind === 'animal')).toEqual([]);
  });
});

test('places in the picture are those of the camera', () => {
  // an animal just inside and just outside of the corner that three.js would draw
  meet(['bay'], 70);
  const [h] = sim.wildlife.herds, [a] = h.all, at = { x: a.x, y: sim.land.ground(a.x, a.z) + 1.6, z: a.z }, shot = shotAt({ ...b }, at, 4);
  for (const [yaw, pitch, inside] of [[0.13, 0, true], [0.19, 0, false], [0, 0.085, true], [0, -0.12, false]] as const) {
    const screen = new THREE.PerspectiveCamera();
    screen.position.set(b.x, b.y, b.z);
    screen.rotation.set(-(shot.pitch + pitch), shot.yaw + yaw / Math.cos(shot.pitch), 0, 'YXZ');
    const camera = photoCamera(screen, 4);
    camera.updateMatrixWorld();
    const p = new THREE.Vector3(at.x, at.y, at.z).project(camera);
    expect(Math.max(Math.abs(p.x), Math.abs(p.y)) < 1).toBe(inside);
    expect(recognise(sim, { ...shot, yaw: shot.yaw + yaw / Math.cos(shot.pitch), pitch: shot.pitch + pitch }).some((s) => s.id === 'bay')).toBe(inside);
  }
});

test('every landmark can be recognised, and gets three stars only from close by', () => {
  sim.wildlife.herds.clear();
  const found = new Map<LandmarkId, number[]>();
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (const l of sim.landmarks.around(i * 3000, j * 3000, 2200)) {
    if (found.has(l.kind) && found.get(l.kind)!.length > 1) continue;
    const { long, high } = shapeOf(l.kind), big = Math.max(high, long * l.stretch / 1.5);
    const take = (d: number, fill: number) => { // from the clearest of four sides, high enough to see over trees
      const zoom = Math.min(MOST, Math.max(1, (fill * d * 2 * slopeAt(1)) / big));
      return Math.max(...[0, 1, 2, 3].map((k) => {
        const x = l.x + Math.cos(k * 1.57) * d * 0.7, z = l.z + Math.sin(k * 1.57) * d * 0.7, eye = { x, y: Math.max(l.y, sim.land.surface(x, z)) + d * 0.7, z };
        Object.assign(b, eye);
        sim.time = nextTimeAt(0, 12);
        return recognise(sim, shotAt(eye, { x: l.x, y: l.y + high / 2, z: l.z }, zoom)).find((s) => s.place === l.id)?.stars ?? 0;
      }));
    };
    found.set(l.kind, [...(found.get(l.kind) ?? []), take(Math.max(180, big * 1.5), 0.5)]);
    expect(take(900, 0.5), l.kind).toBeLessThan(3);
  }
  expect(found.size).toBeGreaterThan(25);
  for (const [id, best] of found) expect(Math.max(...best), id).toBeGreaterThan(0);
  expect([...found.values()].filter((all) => Math.max(...all) === 3).length).toBeGreaterThan(found.size * 0.7);
});

test('sights of the night sky have a name but no stars', () => {
  sim.wildlife.herds.clear();
  sim.time = nextTimeAt(0, 23);
  const eye = { x: b.x, y: sim.land.surface(b.x, b.z) + 300, z: b.z }, far = (way: { x: number; y: number; z: number }) => ({ x: eye.x + way.x, y: eye.y + way.y, z: eye.z + way.z }), at = { x: 0, y: 0, z: 0 };
  const moon = shotAt(eye, far(skyWay(sim.hour, at)), 3, { moon: 1, stars: 1 });
  expect(recognise(sim, moon)).toContainEqual({ kind: 'sky', id: 'moon' });
  expect(recognise(sim, { ...moon, moon: 0, stars: 0 })).toEqual([]);
  const north = shotAt(eye, far({ x: 0, y: 0.3, z: -1 }), 1, { stars: 1 });
  expect(recognise(sim, { ...north, lights: 0.4 }).some((s) => s.id === 'aurora')).toBe(true);
  expect(recognise(sim, north).some((s) => s.id === 'aurora')).toBe(false);
  let planets = 0;
  for (const p of sim.nightSky.planets) {
    const way = sim.nightSky.wayTo(sim.nightSky.planetAt(p, sim.time), sim.time, at);
    if (way.y < 0.2) continue;
    planets++;
    expect(recognise(sim, shotAt(eye, far(way), 8, { stars: 1 }))[0]).toEqual({ kind: 'sky', id: p.id });
    expect(recognise(sim, shotAt(eye, far(way), 1, { stars: 1 })).some((s) => s.id === p.id)).toBe(false);
  }
  expect(planets).toBeGreaterThan(0);
  expect(nightAt(sim.time)).toBe(0);
});

test('sizes of animals and landmarks are those of the models', () => {
  for (const [id, s] of Object.entries(SPECIES)) {
    if (['lanternMaw', 'longNeck', 'serpent'].includes(s.body)) continue; // much of them is under water, or winds
    const model = buildAnimal(id, s), size = new THREE.Vector3(), [long, high] = BODIES[s.body];
    model.root.scale.setScalar(1);
    model.root.updateMatrixWorld(true);
    new THREE.Box3().setFromObject(model.body).getSize(size);
    expect(Math.abs(size.x / long - 1), `${id} length`).toBeLessThan(0.17);
    expect(Math.abs(size.y - high), `${id} height`).toBeLessThan(0.2 * high + 0.05);
  }
  for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
    const { long, high, parts } = shapeOf(id);
    expect(parts.length, id).toBeGreaterThan(0);
    expect(long, id).toBeGreaterThan(1);
    expect(high, id).toBeGreaterThanOrEqual(heightOf(id));
  }
});

test('a constellation is named only when it is in the picture as a whole', () => {
  sim.wildlife.herds.clear();
  const eye = { x: b.x, y: sim.land.surface(b.x, b.z) + 300, z: b.z }, at = { x: 0, y: 0, z: 0 }, figures = sim.nightSky.sights.filter((s) => SIGHTS[s.id].kind === 'figure');
  expect(figures.length).toBeGreaterThan(0);
  for (const s of figures) {
    sim.time = nextTimeAt(0, 23);
    for (let day = 0; day < 12 && sim.nightSky.wayTo(s, sim.time, at).y < 0.4; day++) sim.time += DAY_SECONDS;
    const { x, y, z } = sim.nightSky.wayTo(s, sim.time, at), to = { x: eye.x + x, y: eye.y + y, z: eye.z + z };
    const named = (zoom: number, turn = 0) => { const shot = shotAt(eye, to, zoom, { stars: 1 }); return recognise(sim, { ...shot, yaw: shot.yaw + turn }).some((o) => o.id === s.id); };
    expect(named(2), s.id).toBe(true);
    expect(named(5), s.id).toBe(false);
    expect(named(2, 0.35), s.id).toBe(false);
  }
});

describe('names', () => {
  test('everything has one, also what a later version may not know', () => {
    for (const id of Object.keys(SPECIES)) expect(subjectName({ kind: 'animal', id })).toBeTruthy();
    for (const id of YOUNG) expect(SPECIES[id], id).toBeDefined();
    expect(subjectName({ kind: 'sky', id: 'hole' })).toBe('Black hole');
    for (const kind of ['animal', 'landmark', 'sky'] as const) expect(subjectName({ kind, id: 'gone' })).toBeNull();
  });

  test('others of the same family are not told, and older photos have no name', () => {
    expect(subjectWords(undefined)).toBeNull();
    expect(subjectWords([{ kind: 'animal', id: 'gone', stars: 3 }])).toBeNull();
    expect(subjectWords([{ kind: 'animal', id: 'buck', stars: 2 }, { kind: 'animal', id: 'fawn', stars: 2 }, { kind: 'landmark', id: 'igloo', stars: 1 }, { kind: 'sky', id: 'moon' }, { kind: 'sky', id: 'comet' }]))
      .toMatchObject({ name: 'Buck', stars: 2, others: 'with Igloo and Moon' });
    expect(subjectWords([{ kind: 'sky', id: 'moon' }])).toMatchObject({ name: 'Moon', stars: 0, others: '' });
  });
});

describe('fish', () => {
  /** The nearest school of this kind, photographed from straight above. */
  const above = (look: string, high: number, zoom = MOST) => {
    sim.wildlife.herds.clear();
    sim.time = nextTimeAt(0, 12);
    const s = sim.fishes.within(0, 0, 6000).find((q) => q.kind.fish === look)!;
    Object.assign(b, { x: s.x, y: 1000, z: s.z }); // or they would make way for it
    const f = swimmer(s, 0, sim.time, sim.time, b, { x: 0, y: 0, z: 0, dir: 0, long: 0, hurry: 0 });
    Object.assign(b, { x: f.x + 1, y: s.water + high, z: f.z });
    const g = swimmer(s, 0, sim.time, sim.time, b, f);
    return recognise(sim, shotAt({ ...b }, { x: g.x, y: g.y, z: g.z }, zoom)).filter((q) => q.id === look);
  };

  test('are recognised from above, the closer the better, and not from too far', () => {
    for (const look of ['pike', 'roach']) {
      const [near] = above(look, 30);
      expect(near, look).toBeDefined();
      expect(subjectName(near), look).toBe(look[0].toUpperCase() + look.slice(1));
      expect(above(look, 30)[0].stars!).toBeGreaterThanOrEqual(above(look, 70)[0]?.stars ?? 0);
      expect(above(look, 270, 1), look).toEqual([]);
    }
  });
});
