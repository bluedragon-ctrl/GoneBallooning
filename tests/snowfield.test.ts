import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, HERDS } from '../src/data/animals';
import { BIOMES, SITES } from '../src/data/biomes';
import { PLANTS } from '../src/data/plants';
import { landmarkKind } from '../src/data/landmarks';
import type { Frame } from '../src/render/frame';
import { Ribbons } from '../src/render/ribbons';
import { GroundDrift } from '../src/render/groundDrift';
import { pickHerd } from '../src/sim/animals';
import type { PlacedSite } from '../src/sim/land';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, SNOW = BIOMES.findIndex((b) => b.name === 'Snowfield'), at = (name: string) => SITES.findIndex((s) => s.name === name);
const worlds = ['1', '2', '3', '4', '5', '6'].map((seed) => new Simulation(seed));
/** Chunks that lie deep in the snow. */
const deep = worlds.flatMap((s) => {
  const out: { s: Simulation; cx: number; cz: number }[] = [];
  for (let i = -80; i < 80; i += 4) for (let j = -80; j < 80; j += 4) if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => s.land.at((i + a) * S, (j + b) * S).biome[SNOW] > 0.9)) out.push({ s, cx: i, cz: j });
  return out.slice(0, 60);
});
const sites = worlds.flatMap((s) => s.land.sitesWithin(0, 0, 14000).map((p) => ({ s, p })));
const middle = ({ s, p }: { s: Simulation; p: PlacedSite }) => s.land.at(p.x, p.z);

test('the snow land is bare: most of it has no tree at all, but some groups stand in it', () => {
  expect(deep.length).toBeGreaterThan(60);
  const trees = deep.map(({ s, cx, cz }) => s.plants.list(cx, cz, 'big').filter((p) => !PLANTS[p.kind].rock).length);
  expect(trees.filter((n) => n < 2).length / trees.length).toBeGreaterThan(0.75);
  expect(trees.some((n) => n > 4)).toBe(true);
  expect(trees.reduce((a, b) => a + b) / trees.length).toBeLessThan(3);
});

test('frozen lakes lie only in the snow and are level ice at the height of the land, without trees or ponds', () => {
  const lakes = sites.filter(({ p }) => p.type === at('Frozen lake'));
  expect(lakes.length).toBeGreaterThan(15);
  let level = 0;
  for (const l of lakes) {
    if (middle(l).lake > 0 || middle(l).mount > 0) continue;
    const { s, p } = l, hs = [0, 1, 2, 3, 4, 5].map((k) => s.land.ground(p.x + 0.25 * p.r * Math.cos(k), p.z + 0.25 * p.r * Math.sin(k)));
    if (hs.every((h) => Math.abs(h - p.level - 0.8) < 0.03)) level++;
  }
  expect(level / lakes.length).toBeGreaterThan(0.7);
  // no ponds or marshes, but for a rare one where the bank of a river changes the climate
  const wet = sites.filter(({ p }) => p.type === at('Pond') || p.type === at('Marsh'));
  expect(wet.filter((l) => middle(l).biome[SNOW] > 0.75).length / wet.length).toBeLessThan(0.01);
});

test('the balloon can stand on the ice', () => {
  const { s: { seed }, p } = sites.find((l) => l.p.type === at('Frozen lake') && middle(l).lake === 0 && Math.abs(middle(l).h - l.p.level - 0.8) < 0.01)!, s = new Simulation(seed);
  s.teleport(p.x, p.z, 6);
  s.balloon.heat = 0;
  for (let i = 0; i < 20 / CFG.step; i++) s.step({ burn: false, vent: true, lever: 0 });
  expect(s.balloon.y - p.level).toBeGreaterThan(0.5);
  expect(s.balloon.y - p.level).toBeLessThan(6);
});

test('hot springs are rare pools of open water', () => {
  const springs = sites.filter(({ p }) => p.type === at('Hot spring')), lakes = sites.filter(({ p }) => p.type === at('Frozen lake'));
  expect(springs.length).toBeGreaterThan(1);
  expect(springs.length).toBeLessThan(lakes.length / 3);
  expect(springs.filter((l) => middle(l).h < l.p.level - 1 && middle(l).water === l.p.level).length / springs.length).toBeGreaterThan(0.7);
});

test('few herds live in the snow; wolves come by night, grouse by day', () => {
  const herds = (name: string) => {
    let n = 0, chunks = 0;
    for (const { seed } of worlds) {
      const s = new Simulation(seed);
      for (let i = 0, places = 0; i < 3000 && places < 12; i++) {
        const x = Math.cos(i * 2.4) * 250 * Math.sqrt(i), z = Math.sin(i * 2.4) * 250 * Math.sqrt(i);
        if (s.land.nameAt(x, z) !== name) continue;
        s.wildlife.herds.clear();
        s.teleport(x, z, 60);
        n += [...s.wildlife.herds].filter((h) => !h.giant && !h.pen).length;
        chunks += 9;
        places++;
      }
    }
    return n / chunks;
  };
  expect(herds('Snowfield')).toBeLessThan(0.5 * herds('Meadow'));
  const r = mulberry(5), share = (hour: number, id: string) => Array.from({ length: 4000 }, () => pickHerd(HERDS.snow, hour, r)).filter((h) => h.includes(id)).length / 4000;
  expect(share(12, 'whiteWolf')).toBe(0);
  expect(share(23, 'whiteWolf')).toBeGreaterThan(0.08);
  expect(share(12, 'snowGrouse')).toBeGreaterThan(0.06);
  expect(share(23, 'snowGrouse')).toBe(0);
});

describe('mammoths', () => {
  const n = GIANTS.findIndex((g) => g.id === 'mammoth');
  const find = () => {
    for (const s of worlds) for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) {
      const p = s.wildlife.giantIn(i, j, n);
      if (p) return { s: new Simulation(s.seed), p };
    }
    throw new Error('no mammoths');
  };
  test('show from afar by day as one herd that does not stand inside each other or the balloon', () => {
    const { s, p } = find(), b = s.balloon;
    s.time = 0;
    s.teleport(p.x + 900, p.z, 60);
    const all = [...s.wildlife.herds].find((h) => h.giant?.id === 'mammoth')!.all;
    expect(all.length).toBe(4);
    all.forEach((a, i) => all.slice(i + 1).forEach((o) => expect(Math.hypot(a.x - o.x, a.z - o.z)).toBeGreaterThan(5)));
    const [a] = all;
    Object.assign(b, { x: a.x + 0.5, z: a.z, y: s.land.surface(a.x, a.z) + 0.5 });
    for (let i = 0; i < 240; i++) s.wildlife.step(b, CFG.step);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2.4);
  });
});

test('drifting snow shows over the snow land only, and moves with the wind at the ground', () => {
  const draw = (s: Simulation, x: number, z: number) => {
    s.teleport(x, z, 30);
    const scene = new THREE.Scene(), view = new GroundDrift(scene, s), f = { gameDt: 0.1, t: 0, calm: false, daylight: 1, x, y: s.balloon.y, z, origin: { x, z } } as Frame;
    for (let i = 0; i < 160; i++) view.update(f);
    const mesh = scene.children[0] as THREE.Mesh, before = Float32Array.from(mesh.geometry.attributes.position.array);
    view.update(f);
    const p = mesh.geometry.attributes.position, w = s.windAt(x, z, s.land.surface(x, z) + 1.3, { x: 0, y: 0, z: 0 });
    let along = 0;
    for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - before[i * 3], dz = p.getZ(i) - before[i * 3 + 2]; if (Math.hypot(dx, dz) < 5) along += dx * w.x + dz * w.z; }
    return { shown: mesh.visible, along };
  };
  const { s, cx, cz } = deep.find((d) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => d.s.land.at((d.cx + 0.5 + i) * S, (d.cz + 0.5 + j) * S).h > 2)))!;
  const snow = draw(s, (cx + 0.5) * S, (cz + 0.5) * S);
  expect(snow.shown).toBe(true);
  expect(snow.along).toBeGreaterThan(0);
  const STEPPE = BIOMES.findIndex((b) => b.name === 'Dry steppe');
  const green = Array.from({ length: 4000 }, (_, i) => [Math.cos(i * 2.4) * 150 * Math.sqrt(i), Math.sin(i * 2.4) * 150 * Math.sqrt(i)]).find(([x, z]) => s.land.at(x, z).biome[SNOW] < 0.001 && s.land.at(x, z).biome[STEPPE] < 0.001 && s.land.at(x + 330, z).biome[SNOW] < 0.01 && s.land.at(x - 330, z).biome[SNOW] < 0.01 && s.land.at(x, z + 330).biome[SNOW] < 0.01 && s.land.at(x, z - 330).biome[SNOW] < 0.01)!;
  expect(draw(s, green[0], green[1]).shown).toBe(false);
});

test('cabins, igloos, snowmen and ice spires are found in the snow, on dry ground', () => {
  const found = new Set<string>();
  for (const s of worlds) for (const l of s.landmarks.around(0, 0, 14000)) if (['cabin', 'igloo', 'snowmen', 'spires'].includes(l.kind)) { found.add(l.kind); expect(s.land.nameAt(l.x, l.z), l.id).toBe('Snowfield'); expect(s.land.ground(l.x, l.z), l.id).toBeGreaterThan(0.5); }
  expect([...found].sort()).toEqual(['cabin', 'igloo', 'snowmen', 'spires']);
});

test('each snowman wears its own colour, and scarves blow with the wind', () => {
  const ties = landmarkKind('snowmen').ribbons!, r = new Ribbons(ties), { position, color } = r.mesh.geometry.attributes, each = position.count / ties.length;
  r.update(1.5, 0, 0, 1, true); // a usual wind at the ground
  ties.forEach((t, i) => {
    const want = new THREE.Color(t.color!), k = i * each;
    expect(Math.hypot(color.getX(k) - want.r, color.getY(k) - want.g, color.getZ(k) - want.b)).toBeLessThan(0.01);
    expect(position.getX(k + each - 1) - t.x, 'streams along x').toBeGreaterThan(t.long * 0.6);
  });
  expect(new Set(ties.map((t) => t.color)).size).toBeGreaterThan(3);
});
