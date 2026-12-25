import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { HERDS } from '../src/data/animals';
import { BIOMES, SITES } from '../src/data/biomes';
import { landmarkKind } from '../src/data/landmarks';
import { pickHerd } from '../src/sim/animals';
import { newBalloon, stepFlight } from '../src/sim/flight';
import { heightOf, type Landmark } from '../src/sim/landmarks';
import { Obstacles } from '../src/sim/obstacles';
import { patchAt } from '../src/sim/patches';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, HEATH = BIOMES.findIndex((b) => b.name === 'Heath'), DELL = SITES.findIndex((s) => s.name === 'Birch dell');
const worlds = ['1', '2', '3'].map((seed) => new Simulation(seed));
/** Chunks that lie deep in the Heath. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -60; i < 60; i += 3) for (let j = -60; j < 60; j += 3) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).biome[HEATH] > 0.9)) out.push({ s, cx: i, cz: j });
  return out.slice(0, 25);
});

test('the heath is a patchwork of blooming heather, old heather and grass, and each grows in its own patches', () => {
  expect(deep.length).toBeGreaterThan(30);
  const ground = [0, 0, 0], grown: Record<string, number[]> = { heather: [0, 0, 0], oldHeather: [0, 0, 0] };
  for (const { s, cx, cz } of deep) {
    const patch = (x: number, z: number) => patchAt(s.land.noise, BIOMES[HEATH].patches!, x, z);
    for (let a = 0.1; a < 1; a += 0.2) for (let b = 0.1; b < 1; b += 0.2) ground[patch((cx + a) * S, (cz + b) * S)]++;
    for (const p of s.plants.list(cx, cz, 'small')) grown[p.kind]?.splice(patch(cx * S + p.lx, cz * S + p.lz), 1, grown[p.kind][patch(cx * S + p.lx, cz * S + p.lz)] + 1);
  }
  const all = ground.reduce((a, b) => a + b);
  for (const n of ground) expect(n / all).toBeGreaterThan(0.12);
  for (const n of Object.values(grown)) {
    expect(n.reduce((a, b) => a + b)).toBeGreaterThan(1000);
    expect(Math.max(...n) / n.reduce((a, b) => a + b)).toBeGreaterThan(0.7);
  }
});

test('the heath is open, and its pines all lean about the same way', () => {
  let trees = 0;
  const turns: number[] = [];
  for (const { s, cx, cz } of deep) for (const p of s.plants.list(cx, cz, 'big')) if (p.kind === 'windPine') { trees++; turns.push(p.turn); }
  expect(trees).toBeGreaterThan(10);
  expect(trees / deep.length).toBeLessThan(6);
  const x = turns.reduce((a, t) => a + Math.cos(t), 0) / trees, z = turns.reduce((a, t) => a + Math.sin(t), 0) / trees;
  expect(Math.hypot(x, z)).toBeGreaterThan(0.75);
});

test('birch dells have a pool in the middle, with birches and rowans on dry ground around it', () => {
  let dells = 0, wet = 0;
  const trees: Record<string, number> = { birch: 0, rowan: 0 };
  for (const s of worlds) {
    const seen = new Set<string>();
    for (let x = -9000; x < 9000; x += 450) for (let z = -9000; z < 9000; z += 450) for (const p of [...s.land.sitesAround(x, z)]) {
      if (p.type !== DELL || seen.has(p.x + ',' + p.z)) continue;
      seen.add(p.x + ',' + p.z);
      dells++;
      if (s.land.ground(p.x, p.z) < 0) wet++;
      const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S);
      if (dells < 40) for (const q of s.plants.list(cx, cz, 'big')) if (q.kind in trees && Math.hypot(cx * S + q.lx - p.x, cz * S + q.lz - p.z) < p.r) { trees[q.kind]++; expect(q.y).toBeGreaterThan(0); }
    }
  }
  expect(dells).toBeGreaterThan(10);
  expect(wet / dells).toBeGreaterThan(0.85);
  expect(trees.birch).toBeGreaterThan(30);
  expect(trees.rowan).toBeGreaterThan(10);
});

test('the pooka is very rare and only about at night, squirrels and grouse by day', () => {
  const r = mulberry(5), share = (hour: number, id: string) => Array.from({ length: 6000 }, () => pickHerd(HERDS.heath, hour, r)).filter((h) => h.includes(id)).length / 6000;
  expect(share(12, 'pooka')).toBe(0);
  const night = share(23.5, 'pooka');
  expect(night).toBeGreaterThan(0);
  expect(night).toBeLessThan(0.04);
  for (const id of ['squirrel', 'blackcock']) {
    expect(share(12, id)).toBeGreaterThan(0.08);
    expect(share(23.5, id)).toBe(0);
  }
});

test('ground squirrels run home and dive before the balloon, stay down while it is there, and come out again', () => {
  const { s, cx, cz } = deep.find((d) => { const l = d.s.land.at((d.cx + 0.5) * S, (d.cz + 0.5) * S); return l.h > 6 && l.site.every((v) => v === 0); })!, x = (cx + 0.5) * S, z = (cz + 0.5) * S, b = s.balloon;
  s.wildlife.herds.clear();
  const { all } = s.wildlife.add(x, z, Array<string>(5).fill('squirrel'), mulberry(3));
  expect(all.length).toBeGreaterThan(0);
  const go = (away: number, seconds: number) => {
    for (let t = 0; t < seconds; t += CFG.step) {
      Object.assign(b, { x: x + away, z, y: s.land.surface(x, z) + 12 });
      s.wildlife.step(b, CFG.step);
    }
  };
  go(150, 60);
  for (const a of all) {
    expect(a.up).toBe(0);
    expect(Math.hypot(a.x - a.homeX, a.z - a.homeZ)).toBeLessThan(15);
  }
  go(5, 12);
  for (const a of all) {
    expect(a.up).toBe(-1);
    expect(Math.hypot(a.x - a.homeX, a.z - a.homeZ)).toBeLessThan(0.4);
  }
  go(5, 20);
  for (const a of all) expect(a.up).toBe(-1);
  go(150, 15);
  for (const a of all) expect(a.up).toBe(0);
});

test('the crown of a leaning pine is felt on the side it leans to', () => {
  const pine = (turn: number) => new Obstacles((cx, cz) => (cx === 0 && cz === 0 ? [{ x: 50, z: 50, y: 0, r: 1, kind: 'windPine', size: 1, turn }] : []));
  const at = (x: number, z: number) => ({ ...worlds[0].balloon, x, y: 5, z });
  for (const turn of [0, 1.2, -2]) {
    const x = Math.cos(turn), z = -Math.sin(turn); // as three.js turns a model
    expect(pine(turn).branches(at(50 + 4.5 * x, 50 + 4.5 * z))).toBeGreaterThan(pine(turn).branches(at(50 - 4.5 * x, 50 - 4.5 * z)));
  }
});

test('the balloon can land and anchor on top of the granite tor', () => {
  const l: Landmark = { id: 't', kind: 'tor', x: 0, y: 0, z: 0, turn: 0.7, stretch: 1 }, ground = { height: () => 0, obstacles: new Obstacles(() => [], { around: () => [l] }) };
  const b = Object.assign(newBalloon(0, 0, 0), { hovering: false, y: 38, heat: 0.45 });
  for (let k = 0; k < 20 * 60; k++) stepFlight(b, { burn: false, vent: true, lever: 0 }, { x: 0.4, y: 0, z: 0 }, ground, CFG.step);
  expect(b.landed).toBe(true);
  expect(b.y).toBeCloseTo(heightOf('tor'), 1);
});

test('smoke leaves through the roofs, and every landmark of the heath is found in the world', () => {
  for (const id of ['peatCutter', 'longhouse'] as const) for (const s of landmarkKind(id).smoke!)
    expect(landmarkKind(id).blocks.some((b) => Math.abs(b.top - s.y) < 0.05 && Math.hypot(b.x - s.x, b.z - s.z) < 0.01), id).toBe(true);
  const found = new Set(worlds.flatMap((s) => s.landmarks.around(0, 0, 20000).map((l) => l.kind)));
  for (const id of ['runeStone', 'peatCutter', 'shipGraves', 'longhouse', 'tor'] as const) expect(found.has(id), id).toBe(true);
});
