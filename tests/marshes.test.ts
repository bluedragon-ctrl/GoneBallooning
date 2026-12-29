import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, HERDS, SPECIES } from '../src/data/animals';
import { MARSH, SITES } from '../src/data/biomes';
import { GIANT_LILIES } from '../src/data/smallLife';
import { mistOn } from '../src/render/groundMist';
import { pickHerd } from '../src/sim/animals';
import { patchAt } from '../src/sim/patches';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { levelsOf } from '../src/sound/levels';
import { frogChorus } from '../src/sound/voices';

const S = CFG.world.chunk, BEAST = GIANTS.findIndex((g) => g.id === 'lanternMaw');
const worlds = ['1', '3', '6', '10'].map((seed) => new Simulation(seed));
/** Chunks that lie deep in a great marsh. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -84; i < 84; i += 2) for (let j = -84; j < 84; j += 2) if ([[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).site[MARSH] > 0.95)) out.push({ s, cx: i, cz: j });
  return out.slice(0, 20);
});

test('a great marsh is about a third shallow water, and the rest lies low', () => {
  expect(deep.length).toBeGreaterThan(20);
  let wet = 0, all = 0;
  for (const { s, cx, cz } of deep) for (let a = 0.05; a < 1; a += 0.1) for (let b = 0.05; b < 1; b += 0.1) {
    const h = s.land.ground((cx + a) * S, (cz + b) * S);
    all++;
    if (h < 0) wet++;
    expect(h).toBeLessThan(3);
  }
  expect(wet / all).toBeGreaterThan(0.25);
  expect(wet / all).toBeLessThan(0.48);
});

test('reed beds grow in their own patches, willows on dry ground, lilies in the water', () => {
  const { patches } = SITES[MARSH], grown: Record<string, number> = {};
  for (const { s, cx, cz } of deep) for (const layer of ['big', 'small'] as const) for (const p of s.plants.list(cx, cz, layer)) {
    if (s.land.at(cx * S + p.lx, cz * S + p.lz).site[MARSH] < 0.99) continue;
    grown[p.kind] = (grown[p.kind] ?? 0) + 1;
    if (p.kind === 'willow') expect(p.y).toBeGreaterThan(1);
    if (p.kind === 'lily') expect(p.y).toBeLessThan(-0.7);
    if (p.kind === 'reedBed') grown.home = (grown.home ?? 0) + (patchAt(s.land.noise, patches!, cx * S + p.lx, cz * S + p.lz) === 0 ? 1 : 0);
  }
  expect(grown.reedBed / deep.length).toBeGreaterThan(100);
  expect(grown.home / grown.reedBed).toBeGreaterThan(0.9); // its company may stand a few metres outside
  for (const kind of ['willow', 'dead', 'lily', 'tuft', 'bloom']) expect(grown[kind], kind).toBeGreaterThan(0);
  expect(grown.willow / deep.length).toBeLessThan(3);
});

test('mist lies thickest over the marshes', () => {
  const { s, cx, cz } = deep[0];
  expect(mistOn(s.land, (cx + 0.5) * S, (cz + 0.5) * S)[1]).toBeCloseTo(SITES[MARSH].mist!, 0);
});

test('ducks stay on the water, burst up before the balloon and come down on water again', () => {
  const { s, cx, cz } = deep[0], b = s.balloon, x = (cx + 0.5) * S, z = (cz + 0.5) * S;
  s.wildlife.herds.clear();
  Object.assign(b, { x: x + 400, z, y: 100 });
  const { all } = s.wildlife.add(x, z, ['drake', 'duck', 'duck', 'duck'], mulberry(3)), swims = () => { for (const a of all) if (a.up === 0) expect(s.land.ground(a.x, a.z)).toBeLessThan(0); };
  const go = (seconds: number) => { for (let t = 0; t < seconds; t += CFG.step) { s.wildlife.step(b, CFG.step); swims(); } };
  expect(all.length).toBeGreaterThan(0);
  go(60);
  Object.assign(b, { x: all[0].x + 15, z: all[0].z, y: 12 });
  go(2);
  expect(Math.max(...all.map((a) => a.up))).toBeGreaterThan(5);
  Object.assign(b, { x: x + 900, z, y: 100 });
  go(60);
  for (const a of all) expect(a.up).toBe(0);
});

test('the white crane is very rare and only about at dawn', () => {
  const r = mulberry(5), share = (hour: number) => Array.from({ length: 6000 }, () => pickHerd(HERDS.marsh, hour, r)).filter((h) => h.includes('whiteCrane')).length / 6000;
  expect(share(12)).toBe(0);
  expect(share(6)).toBeGreaterThan(0);
  expect(share(6)).toBeLessThan(0.05);
});

test('the lantern beast lies in marsh pools, and stays there while it swims about', () => {
  let found = 0;
  for (const s of worlds) for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
    const p = s.wildlife.giantIn(i, j, BEAST);
    if (!p) continue;
    expect(s.land.nameAt(p.x, p.z)).toBe('Marsh');
    expect(s.land.ground(p.x, p.z)).toBeLessThan(SPECIES.lanternMaw.lowest);
    if (found++ > 2) continue;
    s.weatherOverride = 'clear';
    s.time += ((((23 - s.hour) % 24) + 24) % 24) * 50;
    s.teleport(p.x + 60, p.z, 25);
    const herd = [...s.wildlife.herds].find((h) => h.giant?.id === 'lanternMaw')!, a = herd.all[0], b = s.balloon;
    for (let t = 0; t < 240; t += CFG.step) {
      Object.assign(b, { x: a.x + 40, z: a.z, y: 20 });
      s.wildlife.step(b, CFG.step);
      expect(s.land.ground(a.x, a.z)).toBeLessThan(0);
      expect(s.land.nameAt(a.x, a.z)).toBe('Marsh');
    }
  }
  expect(found).toBeGreaterThan(8);
});

test('giant water lilies are rare, float on open water, and are always in the same places', () => {
  const { s, cx, cz } = deep[0], all = s.lilies.within(cx * S, cz * S, 4000);
  expect(all.length).toBeGreaterThan(0);
  expect(all.length).toBeLessThan(40);
  for (const l of all) expect(s.land.ground(l.x, l.z)).toBeLessThan(-GIANT_LILIES.deep);
  expect(new Simulation(s.seed).lilies.within(cx * S, cz * S, 4000)).toEqual(all);
});

test('frogs call at dusk and after rain, only over a marsh and only when the balloon is low', () => {
  const hear = (o: object) => levelsOf({ power: 0, venting: false, away: 2, speed: 0, gust: 0, frogs: { marsh: 1, above: 5, hour: 12, damp: 0, rain: 0, ...o } }).frogs;
  expect(hear({})).toBe(0);
  expect(hear({ hour: 21 })).toBeGreaterThan(0.8);
  expect(hear({ hour: 3 })).toBe(0);
  expect(hear({ damp: 1 })).toBeGreaterThan(0.8);
  expect(hear({ damp: 1, rain: 1 })).toBeLessThan(0.4);
  expect(hear({ hour: 21, marsh: 0 })).toBe(0);
  expect(hear({ hour: 21, above: 60 })).toBeLessThan(0.4 * hear({ hour: 21 }));
  expect(hear({ hour: 21, above: 140 })).toBe(0);
});

test('the chorus of frogs is neither silent nor too loud, on both sides', () => {
  for (const side of frogChorus(16000)) {
    let most = 0, sum = 0;
    for (const v of side) { most = Math.max(most, Math.abs(v)); sum += v * v; }
    expect(most).toBeLessThan(3);
    expect(Math.sqrt(sum / side.length)).toBeGreaterThan(0.05);
  }
});

test('the hut stands in the water of a marsh, fallen trees lie low, and both are found', () => {
  const found = worlds.flatMap((s) => s.landmarks.around(0, 0, 9000).map((l) => ({ s, l })));
  const trees = found.filter(({ l }) => l.kind === 'fallenTrees'), huts = found.filter(({ l }) => l.kind === 'hagHut');
  expect(trees.length).toBeGreaterThan(15);
  expect(huts.length).toBeGreaterThan(0);
  for (const [list, highest] of [[trees, 1], [huts, -0.3]] as const) for (const { s, l } of list) {
    expect(s.land.nameAt(l.x, l.z)).toBe('Marsh');
    expect(l.y).toBe(0);
    for (let a = 0; a < 6; a += 0.7) expect(s.land.ground(l.x + Math.cos(a) * 6, l.z + Math.sin(a) * 6)).toBeLessThan(highest + 0.6);
  }
});

test('giant water lilies keep clear of landmarks', () => {
  for (const { s, cx, cz } of deep) for (const l of s.lilies.within(cx * S, cz * S, 1500)) expect(s.landmarks.covers(l.x, l.z)).toBe(false);
});
