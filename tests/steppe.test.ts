import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { landmarkKind } from '../src/data/landmarks';
import { GIANTS, HERDS } from '../src/data/animals';
import { SOARERS } from '../src/data/smallLife';
import { BIOMES, SITES } from '../src/data/biomes';
import { PLANTS } from '../src/data/plants';
import type { Frame } from '../src/render/frame';
import { Ribbons } from '../src/render/ribbons';
import { SerpentView } from '../src/render/serpentView';
import { pickHerd, TRAIL } from '../src/sim/animals';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, STEPPE = BIOMES.findIndex((b) => b.name === 'Dry steppe'), SALT = SITES.findIndex((s) => s.name === 'Salt lake');
const worlds = ['1', '2', '3', '4'].map((seed) => new Simulation(seed));
/** Chunks that lie deep in the steppe. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -60; i < 60; i += 3) for (let j = -60; j < 60; j += 3) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).biome[STEPPE] > 0.9)) out.push({ s, cx: i, cz: j });
  return out.slice(0, 40);
});
const giant = (id: string) => {
  const n = GIANTS.findIndex((g) => g.id === id);
  for (const s of worlds) for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) {
    const p = s.wildlife.giantIn(i, j, n);
    if (p) return { s: new Simulation(s.seed), p };
  }
  throw new Error('no ' + id);
};

test('the steppe is almost bare: few trees, and grass in patches with empty land between them', () => {
  expect(deep.length).toBeGreaterThan(40);
  let trees = 0, elms = 0, empty = 0, full = 0;
  for (const { s, cx, cz } of deep) {
    const big = s.plants.list(cx, cz, 'big').filter((p) => !PLANTS[p.kind].rock), small = s.plants.list(cx, cz, 'small');
    trees += big.length;
    elms += big.filter((p) => p.kind === 'elm').length;
    if (small.length < 120) empty++;
    if (small.filter((p) => p.kind === 'featherGrass').length > 250) full++;
  }
  expect(trees / deep.length).toBeLessThan(20);
  expect(elms).toBeGreaterThan(2);
  expect(elms / deep.length).toBeLessThan(0.3);
  expect(empty / deep.length).toBeGreaterThan(0.3);
  expect(full / deep.length).toBeGreaterThan(0.08);
  expect(full / deep.length).toBeLessThan(0.5);
});

test('salt lakes lie in the steppe, shallow enough for cranes to wade', () => {
  let lakes = 0, wade = 0;
  for (const s of worlds) {
    const seen = new Set<string>();
    for (let x = -9000; x < 9000; x += 450) for (let z = -9000; z < 9000; z += 450) for (const p of [...s.land.sitesAround(x, z)]) {
      if (p.type !== SALT || seen.has(p.x + ',' + p.z)) continue;
      seen.add(p.x + ',' + p.z);
      lakes++;
      const h = s.land.ground(p.x, p.z);
      if (h < 0 && h > -0.8) wade++;
    }
  }
  expect(lakes).toBeGreaterThan(10);
  expect(wade / lakes).toBeGreaterThan(0.85);
});

test('the wind horse is very rare and comes at dawn, bustards and vipers by day, wolves by night', () => {
  const r = mulberry(5), share = (hour: number, id: string) => Array.from({ length: 6000 }, () => pickHerd(HERDS.steppe, hour, r)).filter((h) => h.includes(id)).length / 6000;
  expect(share(12, 'windHorse')).toBe(0);
  expect(share(6, 'windHorse')).toBeGreaterThan(0.005);
  expect(share(6, 'windHorse')).toBeLessThan(0.05);
  for (const id of ['bustard', 'viper']) {
    expect(share(12, id)).toBeGreaterThan(0.06);
    expect(share(23, id)).toBe(0);
  }
  expect(share(12, 'wolf')).toBe(0);
  expect(share(23, 'wolf')).toBeGreaterThan(0.08);
  for (const name of Object.keys(SOARERS.eagles)) expect(BIOMES.some((b) => b.name === name), name).toBe(true);
});

describe('legendary animals', () => {
  test('the body of the earth serpent follows its head, on the ground, and the drawn one lies along it', () => {
    const { s, p } = giant('serpent'), b = s.balloon;
    s.time = 0;
    s.teleport(p.x + 90, p.z, 60);
    const a = [...s.wildlife.herds].find((h) => h.giant?.id === 'serpent')!.all[0], first = a.trail!.map((t) => ({ ...t }));
    for (let i = 0; i < 60 * 60; i++) { Object.assign(b, { x: a.x + 60, z: a.z, y: 70 }); s.wildlife.step(b, CFG.step); }
    const { trail } = a, moved = Math.floor(a.gone! / TRAIL);
    expect(moved).toBeGreaterThan(10);
    expect(trail!.length).toBe(first.length);
    expect(trail![moved + 3]).toEqual(first[3]); // it goes exactly where the head went
    for (let i = 1; i < trail!.length; i++) {
      expect(Math.hypot(trail![i].x - trail![i - 1].x, trail![i].z - trail![i - 1].z)).toBeLessThan(TRAIL * 1.1);
      expect(trail![i].y).toBeCloseTo(s.land.ground(trail![i].x, trail![i].z), 6);
    }
    const scene = new THREE.Scene(), view = new SerpentView(scene), f = { gameDt: 9, t: 1, calm: false, origin: { x: a.x, z: a.z } } as Frame;
    view.start();
    view.draw(a, f);
    const at = (scene.children[0] as THREE.Mesh).geometry.attributes.position;
    for (let i = 0; i < at.count; i += 7) {
      const x = at.getX(i) + a.x, y = at.getY(i), z = at.getZ(i) + a.z;
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(Math.min(...trail!.map((t) => Math.hypot(t.x - x, t.z - z)))).toBeLessThan(6);
      expect(y).toBeLessThan(s.land.ground(x, z) + 9);
    }
  });
  test('nobody can stand inside the serpent', () => {
    const { s, p } = giant('serpent'), b = s.balloon;
    s.time = 0;
    s.teleport(p.x + 500, p.z, 60);
    const a = [...s.wildlife.herds].find((h) => h.giant?.id === 'serpent')!.all[0], t = a.trail![50];
    Object.assign(b, { x: t.x + 0.4, z: t.z, y: t.y + 0.5 });
    for (let i = 0; i < 240; i++) s.wildlife.step(b, CFG.step);
    expect(Math.min(...a.trail!.slice(8, -8).map((q) => Math.hypot(q.x - b.x, q.z - b.z)))).toBeGreaterThan(2);
  });
  test('centaurs show from afar by day as one herd, and only step aside for the balloon', () => {
    const { s, p } = giant('centaur'), b = s.balloon, here = () => [...s.wildlife.herds].find((h) => h.giant?.id === 'centaur');
    s.time = 0;
    s.teleport(p.x + 900, p.z, 60);
    const { all } = here()!;
    expect(all.length).toBeGreaterThan(4);
    for (const a of all) expect(s.land.ground(a.x, a.z)).toBeGreaterThan(0.7);
    const a = all[0];
    a.state = 'graze';
    Object.assign(b, { x: a.x + 3, z: a.z, y: s.land.surface(a.x, a.z) + 1 });
    s.wildlife.step(b, CFG.step);
    expect(a.state).toBe('walk');
    s.time = 15 * 50; // 23:00
    s.teleport(p.x + 2500, p.z, 60);
    s.teleport(p.x + 900, p.z, 60);
    expect(here()).toBeUndefined();
  });
});

test('the ribbons of the cairn stream with the wind and hang down when it is calm', () => {
  const ties = landmarkKind('cairn').ribbons!, r = new Ribbons(ties), at = r.mesh.geometry.attributes.position, each = at.count / ties.length;
  /** Where the end of the first ribbon is, seen from its knot. */
  const end = () => ({ x: at.getX(each - 1) - ties[0].x, y: at.getY(each - 1) - ties[0].y, z: at.getZ(each - 1) - ties[0].z });
  for (let i = 0; i < 60; i++) r.update(0, 9, i / 10, 0.1);
  expect(end().z).toBeGreaterThan(ties[0].long * 0.8);
  expect(Math.abs(end().x)).toBeLessThan(1.5);
  for (let i = 0; i < 100; i++) r.update(-5, 0, i / 10, 0.1);
  expect(end().x).toBeLessThan(-ties[0].long * 0.6);
  for (let i = 0; i < 200; i++) r.update(0, 0, i / 10, 0.1);
  expect(end().y).toBeLessThan(-ties[0].long * 0.9);
});
