import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, SPECIES } from '../src/data/animals';
import { FISH, SCHOOLS } from '../src/data/fish';
import { landmarkKind } from '../src/data/landmarks';
import { FishView } from '../src/render/fishView';
import type { Frame } from '../src/render/frame';
import { along } from '../src/sim/fish';
import { Simulation } from '../src/sim/simulation';

const worlds = ['2', '3'].map((seed) => new Simulation(seed));

describe('fish', () => {
  const all = worlds.map((s) => ({ s, schools: s.fishes.within(0, 0, 3500) }));
  test('live in every kind of water, and most kinds are met', () => {
    const kinds = new Set(all.flatMap(({ schools }) => schools.map((q) => q.kind.name))), places = new Set(all.flatMap(({ s, schools }) => schools.map((q) => s.land.nameAt(q.x, q.z))));
    for (const p of ['Lake', 'River', 'Stream', 'Pond']) expect([...places], p).toContain(p);
    expect(kinds.size).toBeGreaterThanOrEqual(SCHOOLS.length - 1);
  });
  test('swim only where the water is deep enough, all the way round', () => {
    for (const { s, schools } of all) for (const q of schools.slice(0, 250)) for (let t = 0; t < 400; t += 23) {
      const p = along(q, t, 0, { x: 0, z: 0, dir: 0 });
      expect(s.land.footing(p.x, p.z), q.kind.name).toBeLessThan(-0.6);
    }
  });
  test('go where they look, at about their speed', () => {
    for (const q of all[0].schools.slice(0, 60)) {
      const p = along(q, 100, 0, { x: 0, z: 0, dir: 0 }), n = along(q, 100.1, 0, { x: 0, z: 0, dir: 0 }), d = Math.hypot(n.x - p.x, n.z - p.z);
      expect((Math.cos(p.dir) * (n.x - p.x) - Math.sin(p.dir) * (n.z - p.z)) / d).toBeGreaterThan(0.95);
      expect(d / 0.1).toBeLessThan(2 * q.kind.speed);
    }
  });
  test('are always in the same places', () => {
    const { s } = all[0], near = s.fishes.within(500, 500, 800);
    expect(new Simulation(s.seed).fishes.within(500, 500, 800)).toEqual(near);
  });
  test('are met at nearly every landmark on the water', () => {
    let some = 0, none = 0;
    for (const s of worlds) for (const l of s.landmarks.around(0, 0, 4000)) {
      const { place, radius } = landmarkKind(l.kind);
      if (!['water', 'across', 'bank'].includes(place)) continue;
      if (s.fishes.within(l.x, l.z, radius + FISH.landmark).length) some++;
      else none++;
    }
    expect(some).toBeGreaterThan(8);
    expect(none / (some + none)).toBeLessThan(0.15);
  });
  test('all are drawn under the water, also as they make way for the balloon', () => {
    const { s, schools } = all[0], scene = new THREE.Scene(), view = new FishView(scene, s), q = schools.find((k) => k.kind.name === 'Shoal of roach')!;
    s.weatherOverride = 'clear';
    let drawn = 0;
    for (const y of [40, 6]) {
      const frame: Frame = { dt: 5, t: 1, gameDt: 0.016, alpha: 1, x: q.x, y, z: q.z, dx: 0, dz: 0, origin: { x: q.x, z: q.z }, daylight: 1, reach: 1000, calm: false };
      view.update(frame);
      scene.traverse((o) => {
        if (!(o instanceof THREE.InstancedMesh) || !o.geometry.attributes.swim) return;
        for (let i = 0; i < o.count; i++, drawn++) for (let k = 0; k < 16; k++) expect(Number.isFinite(o.instanceMatrix.array[16 * i + k])).toBe(true);
      });
    }
    expect(drawn).toBeGreaterThan(200);
  });
});

describe('giants of the lakes', () => {
  for (const id of ['oldCatfish', 'giantKoi', 'longNeck']) test(`${id}: lives in deep lakes and stays there, also with the balloon above it`, () => {
    const n = GIANTS.findIndex((g) => g.id === id), kind = GIANTS[n], { lowest, deep } = SPECIES[id];
    let found = 0;
    for (const s of worlds) for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
      const p = s.wildlife.giantIn(i, j, n);
      if (!p) continue;
      expect(s.land.nameAt(p.x, p.z)).toBe('Lake');
      expect(s.land.ground(p.x, p.z)).toBeLessThan(lowest);
      if (found++ > 1) continue;
      s.weatherOverride = 'clear';
      s.time += ((((kind.hours[0] + 2 - s.hour) % 24) + 24) % 24) * 50;
      s.teleport(p.x + 60, p.z, 25);
      const a = [...s.wildlife.herds].find((h) => h.giant?.id === id)!.all[0], b = s.balloon;
      let far = 0;
      for (let t = 0; t < 300; t += CFG.step) {
        Object.assign(b, { x: a.x + 10, z: a.z, y: deep ? 0 : 20 });
        const { x, z } = a;
        s.wildlife.step(b, CFG.step);
        far += Math.hypot(a.x - x, a.z - z);
        if (deep) expect(b.x).toBe(x + 10); // it passes below
        expect(s.land.ground(a.x, a.z)).toBeLessThan(-(deep ?? 4) - 1);
      }
      expect(far).toBeGreaterThan(60);
    }
    expect(found).toBeGreaterThan(id === 'longNeck' ? 5 : 10);
    expect(found).toBeLessThan(140);
  });
});
