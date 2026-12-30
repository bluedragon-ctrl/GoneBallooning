import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { HERDS } from '../src/data/animals';
import { BIOMES, SITES } from '../src/data/biomes';
import { PLANTS } from '../src/data/plants';
import { landmarkKind } from '../src/data/landmarks';
import { SCALE } from '../src/data/scale';
import { AnimalView } from '../src/render/animalView';
import type { Frame } from '../src/render/frame';
import { pickHerd } from '../src/sim/animals';
import { heightOf } from '../src/sim/landmarks';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, WOOD = BIOMES.findIndex((b) => b.name === 'Pine forest'), BOG = SITES.findIndex((s) => s.name === 'Forest bog');
const worlds = ['1', '2', '3'].map((seed) => new Simulation(seed));
/** Chunks that lie deep in the Pine forest. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -60; i < 60; i += 3) for (let j = -60; j < 60; j += 3) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).biome[WOOD] > 0.9)) out.push({ s, cx: i, cz: j });
  return out.slice(0, 40);
});

test('spruces close the forest, with clearings to land in, and Scots pines stand on rises', () => {
  expect(deep.length).toBeGreaterThan(30);
  let trees = 0, open = 0, spots = 0, old = 0, above = 0;
  for (const { s, cx, cz } of deep) {
    const all = s.plants.list(cx, cz, 'big').filter((p) => !PLANTS[p.kind].rock);
    trees += all.length;
    for (const p of all) if (p.kind === 'scots') {
      const x = cx * S + p.lx, z = cz * S + p.lz;
      old++;
      if (p.y > (s.land.ground(x + 45, z) + s.land.ground(x - 45, z)) / 2 + 1.4) above++;
    }
    for (let x = 20; x < S; x += 20) for (let z = 20; z < S; z += 20) {
      const l = s.land.at(cx * S + x, cz * S + z);
      if (l.h < 1.5 || l.site.some((v) => v > 0)) continue;
      spots++;
      if (all.every((p) => Math.hypot(p.lx - x, p.lz - z) > PLANTS[p.kind].shape!.wide * p.size + 6)) open++;
    }
  }
  expect(trees / deep.length).toBeGreaterThan(110);
  expect(open / spots, 'open').toBeGreaterThan(0.08);
  expect(open / spots, 'open').toBeLessThan(0.45);
  expect(old / deep.length).toBeGreaterThan(2);
  expect(above / old, 'on rises').toBeGreaterThan(0.6);
});

test('forest bogs have pools between dry ground, with small pines and cotton grass only on the dry part', () => {
  let bogs = 0, mixed = 0, pines = 0, cotton = 0;
  for (const s of worlds) {
    const seen = new Set<string>();
    for (let x = -9000; x < 9000; x += 450) for (let z = -9000; z < 9000; z += 450) for (const p of [...s.land.sitesAround(x, z)]) {
      if (p.type !== BOG || seen.has(p.x + ',' + p.z)) continue;
      seen.add(p.x + ',' + p.z);
      bogs++;
      let wet = 0, n = 0;
      for (let a = -40; a <= 40; a += 8) for (let b = -40; b <= 40; b += 8) { n++; if (s.land.ground(p.x + a, p.z + b) < 0) wet++; }
      if (wet / n > 0.05 && wet / n < 0.7) mixed++;
      if (bogs > 25) continue;
      const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S);
      for (const q of s.plants.list(cx, cz, 'big')) if (q.kind === 'bogpine') { pines++; expect(q.y).toBeGreaterThanOrEqual(0.2); }
      for (const q of s.plants.list(cx, cz, 'small')) if (q.kind === 'cotton') { cotton++; expect(q.y).toBeGreaterThan(0); }
    }
  }
  expect(bogs).toBeGreaterThan(10);
  expect(mixed / bogs).toBeGreaterThan(0.75);
  expect(pines).toBeGreaterThan(30);
  expect(cotton).toBeGreaterThan(1000);
});

test('wolves are about from dusk to dawn, capercaillies by day', () => {
  const r = mulberry(5), share = (hour: number, id: string) => Array.from({ length: 3000 }, () => pickHerd(HERDS.pine, hour, r)).filter((h) => h.includes(id)).length / 3000;
  expect(share(23, 'wolf')).toBeGreaterThan(0.1);
  expect(share(12, 'wolf')).toBe(0);
  expect(share(12, 'capercaillie')).toBeGreaterThan(0.1);
  expect(share(23, 'capercaillie')).toBe(0);
});

describe('capercaillies', () => {
  const near = () => {
    const { s, cx, cz } = deep.find((d) => { const l = d.s.land.at((d.cx + 0.5) * S, (d.cz + 0.5) * S); return l.h > 6 && l.site.every((v) => v === 0); })!, x = (cx + 0.5) * S, z = (cz + 0.5) * S;
    s.wildlife.herds.clear();
    const herd = s.wildlife.add(x, z, Array<string>(4).fill('capercaillie'), mulberry(3));
    expect(herd.all.length).toBeGreaterThan(0);
    return { s, x, z, herd };
  };
  test('they burst up before the balloon, fly away from it, and come down on dry, free ground', () => {
    const { s, x, z, herd } = near(), b = s.balloon;
    Object.assign(b, { x: x + 300, z, y: s.land.surface(x, z) + 12 });
    for (let i = 0; i < 20 * 60; i++) s.wildlife.step(b, CFG.step);
    for (const a of herd.all) expect(a.up).toBe(0);
    b.x = x + 20;
    let high = 0, before = herd.all.map((a) => a.up);
    for (let i = 0; i < 40 * 60; i++) {
      s.wildlife.step(b, CFG.step);
      herd.all.forEach((a, k) => { high = Math.max(high, a.up); expect(Math.abs(a.up - before[k])).toBeLessThan(0.2); });
      before = herd.all.map((a) => a.up);
    }
    expect(high).toBeGreaterThan(15);
    for (const a of herd.all) {
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(35);
      expect(a.up).toBe(0);
      expect(s.land.ground(a.x, a.z)).toBeGreaterThan(0.2);
    }
  });
  test('they are drawn in the air while they fly, and on the ground otherwise', () => {
    const { s, x, z, herd } = near(), scene = new THREE.Scene(), view = new AnimalView(scene, s), m = new THREE.Matrix4();
    const f: Frame = { dt: 0.016, t: 1, gameDt: 0.016, alpha: 1, x, y: 30, z, dx: 0, dz: 0, origin: { x, z }, daylight: 1, reach: 1000, calm: false };
    const lowest = () => {
      let low = Infinity;
      view.update(f);
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); low = Math.min(low, m.elements[13]); } });
      return low;
    };
    const ground = Math.min(...herd.all.map((a) => s.land.ground(a.x, a.z)));
    expect(Math.abs(lowest() - ground)).toBeLessThan(0.3);
    for (const a of herd.all) Object.assign(a, { state: 'run', up: 12, pup: 12 });
    expect(lowest()).toBeGreaterThan(ground + 11);
  });
});

test('the lookout tower carries a beacon whose smoke shows the wind, high above the pines', () => {
  const tower = landmarkKind('lookout'), [fire] = tower.fires!, [smoke] = tower.smoke!;
  expect(fire.kind).toBe('bowl');
  expect(fire.y).toBeGreaterThan(2 * SCALE.north[1]);
  expect(smoke.y).toBeGreaterThan(fire.y);
});

test('the camp smokes from its chimney, the church rises far above the forest, and the giant breathes', () => {
  const camp = landmarkKind('woodcutters'), [chimney] = camp.smoke!;
  expect(camp.blocks.some((b) => Math.abs(b.top - chimney.y) < 0.01 && b.x === chimney.x && b.z === chimney.z)).toBe(true);
  expect(camp.glow!.lights.length).toBe(1);
  expect(camp.fires!.map((f) => f.kind)).toEqual(['campfire']);
  expect(heightOf('staveChurch')).toBeGreaterThan(2 * SCALE.north[1]);
  const giant = landmarkKind('sleeper'), [breath] = giant.smoke!;
  expect(heightOf('sleeper')).toBeGreaterThan(40);
  // out of his nose: above stone, close to it, and nothing over it
  const under = giant.blocks.filter((b) => Math.hypot(b.x - breath.x, b.z - breath.z) < 3);
  expect(under.length).toBeGreaterThan(0);
  expect(Math.max(...under.map((b) => b.top)) - breath.y).toBeLessThan(1.5);
  expect(breath.y).toBeGreaterThan(14);
});
