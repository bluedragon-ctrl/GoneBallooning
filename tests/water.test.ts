import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, SPECIES } from '../src/data/animals';
import { FISH, SCHOOLS } from '../src/data/fish';
import { landmarkKind } from '../src/data/landmarks';
import { FishView } from '../src/render/fishView';
import type { Frame } from '../src/render/frame';
import { FISHERS, LODGES, SHORE, SHORE_HERDS } from '../src/data/shores';
import { along } from '../src/sim/fish';
import { toWorld } from '../src/sim/landmarks';
import { fishing } from '../src/sim/shores';
import { Simulation } from '../src/sim/simulation';

const worlds = ['2', '3'].map((seed) => new Simulation(seed));

test('landmarks of lakes and rivers stand where the ground suits them', () => {
  const met = new Set<string>();
  for (const s of worlds) for (const l of s.landmarks.around(0, 0, 14000)) {
    const { needs, place, level } = landmarkKind(l.kind);
    for (const [x, z, from, to] of needs ?? []) {
      const h = s.land.bare.ground(...toWorld(l, x, z)) - l.y;
      expect(h, l.id + ' ' + l.kind).toBeGreaterThanOrEqual(from);
      expect(h, l.id + ' ' + l.kind).toBeLessThanOrEqual(to);
    }
    if (place === 'water') expect(s.land.ground(l.x, l.z), l.id).toBeLessThanOrEqual(Math.min(-1.2, level));
    met.add(l.kind);
  }
  for (const kind of ['fishingHut', 'ferry', 'islandRuin', 'sunkenVillage']) expect([...met], kind).toContain(kind);
});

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
  test('swim from place to place, without a jump, and come round again', () => {
    for (const { s, schools } of all) {
      const roaming = schools.filter((q) => q.track);
      expect(roaming.length / schools.length).toBeGreaterThan(0.4);
      for (const q of roaming.slice(0, 40)) {
        const { lasts } = q.track!, was = along(q, 0, 0, { x: 0, z: 0, dir: 0 }), p = { ...was };
        let far = 0;
        for (let t = 0.5; t < lasts; t += 0.5) {
          along(q, t, 0, p);
          expect(Math.hypot(p.x - was.x, p.z - was.z), q.kind.name).toBeLessThan(q.kind.speed * 1.2);
          expect(Math.cos(p.dir - was.dir), q.kind.name).toBeGreaterThan(0.6);
          expect(s.land.footing(p.x, p.z), q.kind.name).toBeLessThan(-0.6);
          far = Math.max(far, Math.hypot(p.x - q.x, p.z - q.z));
          Object.assign(was, p);
        }
        expect(far).toBeGreaterThan(15);
        expect(far).toBeLessThan(FISH.travel.roam + 40);
        along(q, lasts, 0, p);
        along(q, 0, 0, was);
        expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(0.01);
      }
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
      if (!['water', 'across', 'bank', 'shore', 'shoal'].includes(place)) continue;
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

describe('animals of the shores', () => {
  const S = SHORE.cell;
  /** Nearest shore where this herd is met at this hour, the balloon above it, high enough to scare nobody. */
  const visit = (name: string, id: string, seed = '3', hour = 10) => {
    const s = new Simulation(seed), kind = SHORE_HERDS.find((k) => k.name === name)!;
    s.weatherOverride = 'clear';
    while (Math.abs(s.hour - hour) > 0.1) s.time += 2;
    for (let q = 0; q < 6000; q++) {
      const a = q * 2.4, i = Math.round(0.6 * Math.sqrt(q) * Math.cos(a)), j = Math.round(0.6 * Math.sqrt(q) * Math.sin(a)), met = s.shores.herdAt(i, j, hour);
      if (!met || met.ids[0] !== kind.of[0][0] || Math.hypot(i, j) * S < 500) continue;
      s.teleport(met.shore.bank.x, met.shore.bank.z, 70);
      const near = (h: { all: { x: number; z: number }[] }) => Math.hypot(h.all[0].x - met.shore.bank.x, h.all[0].z - met.shore.bank.z), [herd] = [...s.wildlife.herds].filter((h) => h.all.some((v) => v.id === id)).sort((p, v) => near(p) - near(v));
      if (herd) return { s, herd, met };
    }
    throw new Error('none met: ' + name);
  };
  const run = (s: Simulation, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 60; i++) { s.time += CFG.step; s.wildlife.mark(); s.wildlife.step(s.balloon, CFG.step); each?.(); } };
  const over = (s: Simulation, p: { x: number; z: number }, away: number, up: number) => Object.assign(s.balloon, { x: p.x + away, z: p.z, y: s.land.surface(p.x, p.z) + up, vx: 0, vy: 0, vz: 0 });

  test('all their species exist, and each kind is met somewhere', () => {
    for (const k of [...SHORE_HERDS, LODGES.beavers]) for (const [id] of k.of) expect(SPECIES[id], id).toBeDefined();
    const met = new Set<string>();
    for (const s of worlds) for (let i = -32; i < 32; i++) for (let j = -32; j < 32; j++) {
      const h = s.shores.herdAt(i, j, 12);
      if (!h) continue;
      met.add(h.ids[0]);
      if (h.ids[0] === 'seal') expect(h.shore.land).toBe('Snowfield');
      if (h.ids[0] === 'pelican') expect(h.shore.land === 'Dry steppe' || h.shore.bySteppe).toBe(true);
      expect(s.land.footing(h.shore.bank.x, h.shore.bank.z)).toBeGreaterThan(0);
      expect(s.land.footing(h.shore.water.x, h.shore.water.z)).toBeLessThan(0);
    }
    for (const k of SHORE_HERDS) expect([...met], k.name).toContain(k.of[0][0]);
  });
  test('mountain lakes have ducks, and otters come to high streams too', () => {
    let lakes = 0, ducks = 0;
    for (const s of worlds) {
      const seen = new Set<string>();
      for (const { tarn: t } of s.land.falls.within(0, 0, 9000)) if (t) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
        const a = Math.floor(t.x / S) + i, b = Math.floor(t.z / S) + j, shore = s.shores.shoreIn(a, b);
        if (shore?.name !== 'Mountain lake' || seen.has(a + ',' + b)) continue;
        seen.add(a + ',' + b);
        lakes++;
        expect(shore.y).toBeGreaterThan(0);
        expect(s.shores.above(shore.bank.x, shore.bank.z, shore.y)).toBeLessThan(3);
        if (['drake', 'duck'].includes(s.shores.herdAt(a, b, 12)?.ids[0] ?? '')) ducks++;
      }
    }
    expect(lakes).toBeGreaterThan(3);
    expect(ducks).toBe(lakes);
  });
  test('the same world has the same ones', () => {
    const s = worlds[1], t = new Simulation(s.seed);
    for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) expect(t.shores.herdAt(i, j, 9)).toEqual(s.shores.herdAt(i, j, 9));
    expect(t.shores.lodges(0, 0, 2500)).toEqual(s.shores.lodges(0, 0, 2500));
    expect(t.shores.eagles(0, 0, 2500)).toEqual(s.shores.eagles(0, 0, 2500));
  });
  test('swans with young stay on the water', () => {
    const { s, herd } = visit('Swans', 'cygnet');
    run(s, 60);
    over(s, herd.all[0], 5, 3);
    run(s, 20, () => { for (const a of herd.all) expect(a.up).toBe(0); });
    for (const a of herd.all) expect(s.land.footing(a.x, a.z), a.id).toBeLessThan(0);
  });
  test('a flock of swans flies up from the balloon and comes down on water', () => {
    const { s, herd } = visit('Swans', 'swan', '3'), flock = [...s.wildlife.herds].find((h) => h.all.length > 3 && h.all.every((a) => a.id === 'swan')) ?? herd;
    expect(flock.all.length).toBeGreaterThan(3);
    over(s, flock.all[0], 5, 3);
    run(s, 4);
    expect(flock.all.some((a) => a.up > 1)).toBe(true);
    Object.assign(s.balloon, { x: s.balloon.x + 250, y: s.balloon.y + 90 });
    for (let t = 0; t < 150 && flock.all.some((a) => a.up > 0); t++) run(s, 1);
    for (const a of flock.all) {
      expect(a.up).toBe(0);
      expect(s.land.footing(a.x, a.z)).toBeLessThan(0);
    }
  });
  test('grey geese go up together and come down on land', () => {
    const { s, herd } = visit('Grey geese', 'goose');
    expect(herd.all.length).toBeGreaterThan(3);
    over(s, herd.all[0], 20, 12);
    run(s, 2);
    for (const a of herd.all) expect(a.up).toBeGreaterThan(3);
    over(s, herd.all[0], 600, 60);
    run(s, 90);
    for (const a of herd.all) {
      expect(a.up).toBe(0);
      expect(s.land.footing(a.x, a.z)).toBeGreaterThan(-0.3);
    }
  });
  test.each([['Otters', 'otter', '3'], ['Seals', 'seal', '3']])('%s dive as the balloon comes near, and come back', (name, id, seed) => {
    const { s, herd } = visit(name, id, seed), all = herd.all.filter((a) => !a.species.swims);
    over(s, all[0], 12, 8);
    run(s, 14);
    for (const a of all) {
      expect(a.up).toBe(-1);
      expect(s.land.footing(a.x, a.z)).toBeLessThan(-0.6);
    }
    over(s, all[0], 500, 60);
    const back = new Set<object>();
    run(s, 60, () => { for (const a of all) if (a.up === 0 && Math.hypot(a.x - a.homeX, a.z - a.homeZ) < 0.5 && s.land.footing(a.x, a.z) > -0.4) back.add(a); });
    expect(back.size).toBeGreaterThanOrEqual(all.length - 2); // one or two may be out swimming
  });
  test('beavers come out of their lodge in the evening, which stands in the shallows and keeps the balloon out', () => {
    const s = new Simulation('3'), [l] = s.shores.lodges(0, 0, 6000), beavers = () => [...s.wildlife.herds].filter((h) => h.all[0].id === 'beaver');
    expect(-s.land.footing(l.x, l.z)).toBeGreaterThan(0.3);
    expect(-s.land.footing(l.x, l.z)).toBeLessThan(1.1);
    while (Math.abs(s.hour - 12) > 0.1) s.time += 2;
    s.teleport(l.x + 60, l.z, 60);
    expect(beavers()).toHaveLength(0);
    while (Math.abs(s.hour - 19) > 0.1) s.time += 2;
    s.teleport(l.x + 60, l.z, 60);
    expect(beavers().length).toBeGreaterThan(0);
    run(s, 30);
    for (const a of beavers()[0].all) expect(Math.hypot(a.x - l.x, a.z - l.z)).toBeGreaterThan(LODGES.room);
    over(s, l, 1, 1);
    run(s, 5);
    expect(Math.hypot(s.balloon.x - l.x, s.balloon.z - l.z)).toBeGreaterThan(LODGES.room);
  });
  test('the fishing eagle flies smoothly, and strikes deep water once each round', () => {
    const s = worlds[1], all = s.shores.eagles(0, 0, 5000), at = () => ({ x: 0, z: 0, up: 0, low: 0, fish: 0, since: 0 });
    expect(all.length).toBeGreaterThan(3);
    for (const e of all.slice(0, 6)) {
      let low = Infinity, was = fishing(e, 1000, at());
      for (let t = 1000.1; t < 1000 + 2 * FISHERS.every; t += 0.1) {
        const p = fishing(e, t, at());
        expect(Math.hypot(p.x - was.x, p.up - was.up, p.z - was.z) / 0.1).toBeLessThan(26);
        low = Math.min(low, p.up);
        if (p.up < 1.5) expect(s.land.footing(p.x, p.z)).toBeLessThan(-0.5);
        was = p;
      }
      expect(low).toBeGreaterThan(0.5);
      expect(low).toBeLessThan(1.2);
    }
  });
});
