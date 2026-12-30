import { blocksGeometry } from '../src/render/landmarkModels';
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES, SITES } from '../src/data/biomes';
import { PLANTS, type PlantKind } from '../src/data/plants';
import { landmarkKind } from '../src/data/landmarks';
import type { Frame } from '../src/render/frame';
import { WoodBirds } from '../src/render/woodBirds';
import { nextTimeAt } from '../src/sim/time';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, WOOD = BIOMES.findIndex((b) => b.name === 'Wild wood'), POOL = SITES.findIndex((s) => s.name === 'Forest pool');
const worlds = ['1', '2', '3'].map((seed) => new Simulation(seed));
const TREES: PlantKind[] = ['beech', 'copper', 'lime', 'cherry', 'elder'];
/** Chunks that lie deep in the Wild wood. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -60; i < 60; i += 3) for (let j = -60; j < 60; j += 3) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).biome[WOOD] > 0.95)) out.push({ s, cx: i, cz: j });
  return out;
}).slice(0, 120);

test('the wood is closed, with clearings wide enough to land in, and giants keep their distance', () => {
  expect(deep.length).toBeGreaterThan(40);
  let trees = 0, open = 0, spots = 0, under = 0, cherries = 0;
  for (const { s, cx, cz } of deep) {
    const all = s.plants.list(cx, cz, 'big').filter((p) => TREES.includes(p.kind));
    trees += all.length;
    cherries += all.filter((p) => p.kind === 'cherry').length;
    for (const o of all.filter((p) => p.kind === 'elder')) for (const p of all) if (p !== o) expect(Math.hypot(p.lx - o.lx, p.lz - o.lz)).toBeGreaterThan(PLANTS.elder.room!);
    for (let x = 20; x < S; x += 20) for (let z = 20; z < S; z += 20) {
      const l = s.land.at(cx * S + x, cz * S + z);
      if (l.h < 1.5 || l.site.some((v) => v > 0)) continue;
      spots++;
      if (all.some((p) => Math.hypot(p.lx - x, p.lz - z) < PLANTS[p.kind].shape!.wide * p.size)) under++;
      if (all.every((p) => Math.hypot(p.lx - x, p.lz - z) > PLANTS[p.kind].shape!.wide * p.size + 6)) open++;
    }
  }
  expect(trees / deep.length).toBeGreaterThan(60);
  expect(cherries).toBeGreaterThan(20);
  expect(under / spots, 'under leaves').toBeGreaterThan(0.45);
  expect(open / spots, 'open').toBeGreaterThan(0.08);
  expect(open / spots, 'open').toBeLessThan(0.35);
});

test('forest pools lie in the Wild wood, small and full of water', () => {
  let pools = 0, wet = 0, inside = 0;
  for (const s of [...worlds, ...['4', '5', '6'].map((seed) => new Simulation(seed))]) {
    const seen = new Set<string>();
    for (let x = -9000; x < 9000; x += 450) for (let z = -9000; z < 9000; z += 450) for (const p of s.land.sitesAround(x, z)) {
      if (p.type !== POOL || seen.has(p.x + ',' + p.z)) continue;
      seen.add(p.x + ',' + p.z);
      pools++;
      if (s.land.at(p.x, p.z).biome[WOOD] > 0.5) inside++;
      const h = s.land.ground(p.x, p.z);
      if (h < -0.7 && h > -4) wet++;
    }
  }
  expect(pools).toBeGreaterThan(15);
  expect(wet / pools).toBeGreaterThan(0.9);
  expect(inside / pools).toBeGreaterThan(0.8);
});

describe('birds of the wood', () => {
  const fly = (s: Simulation, x: number, y: number, z: number, daylight: number, turns: number) => {
    const scene = new THREE.Scene(), view = new WoodBirds(scene, s), at: THREE.Vector3[] = [], m = new THREE.Matrix4();
    const f: Frame = { dt: 9, t: 0, gameDt: 0.25, alpha: 1, x, y, z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight, reach: 2500, calm: false };
    s.weatherOverride = 'clear';
    Object.assign(s.balloon, { x, y, z });
    for (let i = 0; i < turns; i++) {
      s.time += 0.25;
      f.t += 0.25;
      s.treeBirds.step(0.25);
      view.update(f);
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); at.push(new THREE.Vector3().setFromMatrixPosition(m)); } });
    }
    return at;
  };
  test('jays by day and an owl by night live in the treetops and leave room for the balloon', () => {
    const { s, cx, cz } = deep[5], x = (cx + 0.5) * S, z = (cz + 0.5) * S, y = s.land.surface(x, z) + 25;
    for (const daylight of [1, 0]) {
      s.time = nextTimeAt(s.time, daylight ? 12 : 0);
      const all = fly(s, x, y, z, daylight, 600);
      expect(all.length).toBeGreaterThan(600);
      for (const p of all) {
        expect([p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
        expect(p.y).toBeGreaterThan(s.land.ground(p.x, p.z) + 3);
      }
    }
  });
  test('birds fly out of a living tree as it wakes, and only then', () => {
    const { s, cx, cz } = deep.find((d) => d.s.land.ground((d.cx + 0.5) * S + 3, (d.cz + 0.5) * S) > 5 && d.s.plants.list(d.cx, d.cz, 'big').length > 150)!, x = (cx + 0.5) * S, z = (cz + 0.5) * S, scene = new THREE.Scene(), view = new WoodBirds(scene, s);
    s.weatherOverride = 'clear';
    s.wildlife.herds.clear();
    const [tree] = s.wildlife.add(x, z, ['livingTree'], () => 0.5)!.all, m = new THREE.Matrix4(), p = new THREE.Vector3();
    const f: Frame = { dt: 9, t: 0, gameDt: 0.1, alpha: 1, x: x - 80, y: s.land.surface(x, z) + 60, z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight: 1, reach: 2500, calm: false };
    s.time = nextTimeAt(s.time, 12);
    Object.assign(s.balloon, { x: f.x, y: f.y, z: f.z });
    const inCrown = () => {
      const at = new Set<string>();
      f.t += 0.1;
      s.treeBirds.step(0.1);
      view.update(f);
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); p.setFromMatrixPosition(m); if (Math.hypot(p.x - tree.x, p.z - tree.z) < 5 && p.y > s.land.ground(tree.x, tree.z) + 15) at.add(p.x.toFixed(1) + p.z.toFixed(1)); } });
      return at.size;
    };
    tree.state = 'graze';
    const before = inCrown();
    tree.state = 'walk';
    expect(inCrown()).toBeGreaterThan(before + 5);
    for (let i = 0; i < 150; i++) inCrown();
    expect(inCrown()).toBeLessThan(5);
  });
  test('ravens perch on old walls', () => {
    const found = worlds.flatMap((s) => s.landmarks.around(0, 0, 13000).map((l) => ({ s, l }))).filter(({ l }) => landmarkKind(l.kind).ravens);
    expect(new Set(found.map(({ l }) => l.kind)).size).toBe(6);
    const { s, l } = found.find(({ l: { kind } }) => kind === 'witchHut')!, all = fly(s, l.x + 60, l.y + 30, l.z, 1, 40);
    expect(all.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < 6 && Math.abs(p.y - l.y - landmarkKind(l.kind).ravens![1]) < 1.5)).toBe(true);
  });
});

test('hearts of the wood stand around forest pools, each pool at most once, with the balloon\'s way down open', () => {
  const found = worlds.flatMap((s) => s.landmarks.around(0, 0, 32000).filter((l) => l.kind === 'heart').map((l) => ({ s, l })));
  expect(found.length).toBeGreaterThan(3);
  expect(new Set(found.map(({ s, l }) => `${worlds.indexOf(s)} ${l.x} ${l.z}`)).size).toBe(found.length);
  for (const { s, l } of found) {
    expect(s.land.sitesAround(l.x, l.z).some((p) => p.type === POOL && p.x === l.x && p.z === l.z)).toBe(true);
    expect(s.land.ground(l.x, l.z)).toBeLessThan(-1);
    expect(s.land.at(l.x, l.z).biome[WOOD]).toBeGreaterThanOrEqual(0.7);
    for (let y = 4; y < 60; y += 4) for (let a = 0; a < 6; a++) expect(s.landmarks.inside(l.x + 8 * Math.cos(a), y, l.z + 8 * Math.sin(a))).toBe(false);
    const water = [0, 1, 2].flatMap((i) => [0, 1, 2].flatMap((j) => { const cx = Math.floor(l.x / S) + i - 1, cz = Math.floor(l.z / S) + j - 1; return s.plants.list(cx, cz, 'small').filter((p) => p.kind === 'lily' && Math.hypot(cx * S + p.lx - l.x, cz * S + p.lz - l.z) < 20); }));
    expect(water.length, 'lilies').toBeGreaterThan(10);
  }
  for (const c of landmarkKind('heart').crowns!) if (c.wide > 2) expect(Math.hypot(c.x, c.z) - c.wide, 'the gap in the leaves').toBeGreaterThan(8);
}); // looks through three worlds, 64 km wide

test('the elven village shines, shows the wind with ribbons at several heights, and stays below 20,000 facets', () => {
  const { blocks, crowns, logs, glow, ribbons } = landmarkKind('elvenVillage');
  expect(glow!.lights.length).toBeGreaterThan(5);
  expect(new Set(ribbons!.map((r) => Math.round(r.y))).size).toBeGreaterThan(3);
  const facets = [blocksGeometry(blocks, crowns, logs), blocksGeometry(glow!.blocks)].reduce((sum, g) => sum + g.getAttribute('position').count / 3, 0);
  expect(facets).toBeLessThan(20000);
  expect(worlds.some((s) => s.landmarks.around(0, 0, 13000).some((l) => l.kind === 'elvenVillage'))).toBe(true);
});

test('charcoal burners\' kilns smoke in the wood, and sunken stairways lead down to a gate', () => {
  for (const kind of ['charcoal', 'stairway'] as const) {
    const found = worlds.flatMap((s) => s.landmarks.around(0, 0, 13000).filter((l) => l.kind === kind).map((l) => ({ s, l })));
    expect(found.length, kind).toBeGreaterThan(3);
    if (kind === 'stairway') for (const { s, l } of found) for (let k = -6; k <= 0; k++) expect(s.land.ground(l.x + Math.sin(l.turn) * k, l.z + Math.cos(l.turn) * k), 'no earth on its floor').toBeLessThan(l.y + 1.05);
  }
  expect(landmarkKind('charcoal').smoke).toHaveLength(1);
});
