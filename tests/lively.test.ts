import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES } from '../src/data/biomes';
import { BURNER_NOISE } from '../src/data/balloon';
import { BlownLeaves } from '../src/render/blownLeaves';
import type { Frame } from '../src/render/frame';
import { GroundDrift } from '../src/render/groundDrift';
import { BurnerNoise } from '../src/sim/burnerNoise';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';
import { Callers } from '../src/sound/callers';

const still = { lever: 0, burn: false, vent: false };

test('a blast is noticed as it begins, and again only after a pause', () => {
  const n = new BurnerNoise(), dt = 0.1, run = (power: number, seconds: number) => Array.from({ length: Math.round(seconds / dt) }, () => n.step(power, dt)).filter(Boolean).length;
  expect(run(0.5, 3)).toBe(0);
  expect(run(1, 5)).toBe(1);
  expect(run(0.3, 5) + run(1, 2)).toBe(0);
  expect(run(0.3, BURNER_NOISE.rest + 1) + run(1, 1)).toBe(1);
});

test('animals close by raise their heads after a blast and do not flee, those far below do not notice', () => {
  const look = (above: number, burn: boolean) => {
    const s = new Simulation('alpha'), fresh = s.wildlife.add(s.balloon.x + 45, s.balloon.z, ['doe', 'doe', 'doe', 'doe'], Math.random);
    fresh.roam!.trip = undefined;
    fresh.roam!.rest = 999;
    for (const a of fresh.all) Object.assign(a, { state: 'graze', left: 99, strayed: false });
    s.balloon.y = s.land.surface(s.balloon.x, s.balloon.z) + above;
    s.step({ ...still, burn });
    let ran = false, most = 0;
    for (let i = 0; i < 2.4 / CFG.step; i++) {
      s.step({ ...still, burn });
      ran ||= fresh.all.some((a) => a.state === 'run');
      most = Math.max(most, fresh.all.filter((a) => a.state === 'look').length);
    }
    return { all: fresh.all.length, most, ran };
  };
  const near = look(40, true);
  expect(near.all).toBeGreaterThan(1);
  expect(near.most).toBe(near.all);
  expect(near.ran).toBe(false);
  expect(look(40, false).most).toBe(0);
  expect(look(200, true).most).toBe(0);
});

test('people in a village look up after a blast higher up than they would by themselves, and go on', () => {
  const s = new Simulation('a'), v = s.villages.around(0, 0, 13000)[0];
  s.time = nextTimeAt(0, 10);
  s.weatherOverride = 'clear';
  Object.assign(s.balloon, { x: v.x, z: v.z, y: v.y + 65 });
  s.folk.populate(s.balloon, 10, 0);
  const l = s.folk.lived.get(v.id)!, live = (seconds: number) => { for (let i = 0; i < seconds / CFG.step; i++) s.folk.step(s.balloon, 10, 0, CFG.step); };
  const up = () => l.people.filter((p) => p.looks > 0.5).length;
  live(3);
  expect(up()).toBe(0);
  s.folk.hear(s.balloon);
  live(2.4);
  expect(up()).toBeGreaterThan(l.people.length / 2);
  live(8);
  expect(up()).toBe(0);
});

test('a dog answers a blast', () => {
  const s = new Simulation('a');
  const seen = s.villages.around(0, 0, 13000).find((v) => {
    s.time = nextTimeAt(0, 10);
    Object.assign(s.balloon, { x: v.x, z: v.z, y: v.y + 60 });
    s.folk.lived.clear();
    s.wildlife.herds.clear();
    s.folk.populate(s.balloon, 10, 0);
    return s.folk.lived.get(v.id)!.kept.some((k) => k.animal.id === 'dog');
  })!;
  expect(seen).toBeDefined();
  const barks = (blast: boolean) => {
    let n = 0;
    for (let i = 0; i < 20; i++) {
      s.blastAt = -Infinity;
      const c = new Callers(s, Math.random), ear = { x: seen.x + 80, y: seen.y + 60, z: seen.z };
      c.update(1, ear, () => []);
      if (blast) s.blastAt = s.time;
      for (let t = 0; t < 4; t += 0.3) if (c.update(0.3, ear, () => []).some((q) => q.call.startsWith('dog'))) { n++; break; }
    }
    return n;
  };
  expect(barks(true)).toBeGreaterThan(barks(false) + 5);
});

/** Dry places deep inside a land. */
const deepIn = (s: Simulation, name: string) => {
  const n = BIOMES.findIndex((b) => b.name === name);
  for (let i = 1; i < 6000; i++) {
    const x = Math.cos(i * 2.4) * 150 * Math.sqrt(i), z = Math.sin(i * 2.4) * 150 * Math.sqrt(i);
    if ([[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]].every(([a, b]) => { const l = s.land.at(x + a, z + b); return l.biome[n] > 0.8 && l.h > 1.5; })) return { x, z };
  }
  throw new Error('no ' + name);
};

const fly = (s: Simulation, at: { x: number; z: number }, above = 25) => {
  s.teleport(at.x, at.z, above);
  const scene = new THREE.Scene(), view = new BlownLeaves(scene, s), f = { gameDt: 0.1, t: 0, calm: false, daylight: 1, ...at, y: s.balloon.y, origin: at } as Frame, mesh = scene.children[0] as THREE.InstancedMesh, m = new THREE.Matrix4(), p = new THREE.Vector3(), size = new THREE.Vector3();
  for (let i = 0; i < 150; i++) view.update(f);
  const read = () => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); return { x: p.x, y: p.y, z: p.z, size: size.setFromMatrixColumn(m, 0).length() }; });
  const before = read();
  view.update(f);
  const after = read();
  let along = 0, against = 0, shown = 0;
  after.forEach((a, i) => {
    if (a.size < 0.05 || before[i].size < 0.05) return;
    shown++;
    const w = s.windAt(at.x + a.x, at.z + a.z, a.y, { x: 0, y: 0, z: 0 });
    if ((a.x - before[i].x) * w.x + (a.z - before[i].z) * w.z > 0) along++; else against++;
  });
  return { visible: mesh.visible, shown, along, against };
};

test('leaves and seeds fly with the wind at their own height, none in rain or around a high balloon', () => {
  const s = new Simulation('alpha');
  s.weather.wet = 0;
  for (const land of ['Wild wood', 'Meadow', 'Dry steppe']) {
    const r = fly(s, deepIn(s, land));
    expect(r.shown, land).toBeGreaterThan(10);
    expect(r.along, land).toBeGreaterThan(r.against * 20);
  }
  const wood = deepIn(s, 'Wild wood');
  expect(fly(s, wood, 200).visible).toBe(false);
  expect(fly(s, deepIn(s, 'Snowfield')).shown).toBe(0);
  s.weather.wet = 0.7;
  expect(fly(s, wood).visible).toBe(false);
});

test('dust drifts over the dry steppe in a strong wind, and rain lays it', () => {
  const s = new Simulation('alpha'), at = deepIn(s, 'Dry steppe'), draw = (wet: number) => {
    s.teleport(at.x, at.z, 30);
    Object.assign(s.weather, { wet, wind: 2 });
    const scene = new THREE.Scene(), view = new GroundDrift(scene, s), f = { gameDt: 0.1, t: 0, calm: false, daylight: 1, ...at, y: s.balloon.y, origin: at } as Frame;
    for (let i = 0; i < 60; i++) view.update(f);
    return scene.children[0].visible;
  };
  expect(draw(0)).toBe(true);
  expect(draw(0.7)).toBe(false);
});
