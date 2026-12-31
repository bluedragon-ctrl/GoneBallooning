import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, HERDS, SPECIES } from '../src/data/animals';
import { COATS } from '../src/data/coats';
import { FLOWER_FIELDS, MOUNTAINS } from '../src/data/biomes';
import { PLANTS } from '../src/data/plants';
import { BANK, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { BirdView } from '../src/render/birdView';
import { AnimalView } from '../src/render/animalView';
import { buildAnimal } from '../src/render/animals/models';
import type { Frame } from '../src/render/frame';
import { chalkGeometry } from '../src/render/landmarkModels';
import { pickHerd } from '../src/sim/animals';
import type { FlowerField } from '../src/sim/flowers';
import type { Landmark } from '../src/sim/landmarks';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const S = CFG.world.chunk, idle = { burn: false, vent: false, lever: 0 };
const worlds = ['1', '2', '3'].map((seed) => new Simulation(seed));
let placed: { s: Simulation; l: Landmark }[] | undefined;
const find = (kind: LandmarkId) => (placed ??= worlds.flatMap((s) => s.landmarks.around(0, 0, 13000).map((l) => ({ s, l })))).filter(({ l }) => l.kind === kind);
const fields = (s: Simulation, reach: number) => {
  const all = new Set<FlowerField>();
  for (let x = -reach; x < reach; x += FLOWER_FIELDS.cell) for (let z = -reach; z < reach; z += FLOWER_FIELDS.cell) for (const f of s.land.flowers.around(x, z)) all.add(f);
  return [...all];
};

describe('flower fields', () => {
  test('they lie in meadows, are sparse and far from round', () => {
    const all = worlds.flatMap((s) => fields(s, 5000).map((f) => ({ s, f }))).filter(({ s, f }) => s.land.at(f.x, f.z).biome[MOUNTAINS] < 0.4); // the high meadows of the mountains have theirs too
    expect(all.length).toBeGreaterThan(30);
    let uneven = 0;
    for (const { s, f } of all) {
      expect(s.land.at(f.x, f.z).biome[0]).toBeGreaterThan(0.5);
      const edge = Array.from({ length: 24 }, (_, i) => {
        let r = 0;
        while (r < 2 * f.r && s.land.flowers.strength(f, f.x + Math.cos(i * 0.262) * r, f.z + Math.sin(i * 0.262) * r) > 0) r += 3;
        return r;
      });
      if (Math.max(...edge) > 1.6 * Math.min(...edge)) uneven++;
    }
    expect(uneven / all.length).toBeGreaterThan(0.9);
    const { s, f } = all[0], cx = Math.floor(f.x / S), cz = Math.floor(f.z / S), flowers = s.plants.list(cx, cz, 'small').filter((p) => p.kind === 'bloom');
    expect(flowers.length).toBeGreaterThan(100);
    expect(flowers.length / (S * S)).toBeLessThan(0.3);
  });
  test('a field goes on without a seam from one chunk to the next, whatever was looked at before', () => {
    const a = new Simulation('2'), b = new Simulation('2'), [f] = fields(b, 4000), cx = Math.floor(f.x / S), cz = Math.floor(f.z / S);
    expect(a.plants.list(cx, cz, 'small')).toEqual(b.plants.list(cx, cz, 'small'));
    expect(a.plants.list(cx, cz, 'big')).toEqual(b.plants.list(cx, cz, 'big'));
  });
});

test('old oaks stand alone, and birches in groves', () => {
  let oaks = 0, birches = 0, close = 0;
  for (const s of worlds) for (let i = 0; i < 900; i++) {
    const cx = (i % 30) * 2 - 30, cz = Math.floor(i / 30) * 2 - 30, big = s.plants.list(cx, cz, 'big'), white = big.filter((p) => p.kind === 'birch');
    for (const o of big.filter((p) => p.kind === 'oak')) {
      oaks++;
      for (const p of big) if (p !== o && !PLANTS[p.kind].rock) expect(Math.hypot(p.lx - o.lx, p.lz - o.lz)).toBeGreaterThan(12);
    }
    birches += white.length;
    close += white.filter((p) => white.some((q) => q !== p && Math.hypot(p.lx - q.lx, p.lz - q.lz) < 25)).length;
  }
  expect(oaks).toBeGreaterThan(20);
  expect(birches).toBeGreaterThan(300);
  expect(close / birches).toBeGreaterThan(0.8);
});

describe('places', () => {
  test('a water mill has its wheel in the water and its house on the bank', () => {
    const all = find('waterMill');
    expect(all.length).toBeGreaterThan(6);
    for (const { s, l } of all) {
      const at = (x: number, z: number) => s.land.ground(l.x + x * Math.cos(l.turn) + z * Math.sin(l.turn), l.z - x * Math.sin(l.turn) + z * Math.cos(l.turn));
      expect(l.y).toBe(BANK.foot);
      expect(at(-1, 7.5)).toBeLessThan(0);
      expect(at(0, 14)).toBeLessThan(-0.5);
      expect(at(0, 0)).toBeGreaterThan(0);
    }
  });
  test('the chalk horse lies on a hillside, seen from below, and faces up', () => {
    const all = worlds.flatMap((s) => s.landmarks.around(0, 0, 20000).filter((l) => l.kind === 'chalkHorse').map((l) => ({ s, l }))); // rare, so a wider look
    expect(all.length).toBeGreaterThan(2);
    for (const { s, l } of all) {
      const c = Math.cos(l.turn), q = Math.sin(l.turn), at = (x: number, z: number) => s.land.ground(l.x + x * c + z * q, l.z - x * q + z * c);
      expect(at(0, -25)).toBeGreaterThan(at(0, 25) + 2.5);
      const n = chalkGeometry(landmarkKind('chalkHorse').chalk!, (x, z) => at(x, z) - l.y).attributes.normal;
      for (let i = 0; i < n.count; i += 3) expect(n.getY(i)).toBeGreaterThan(-0.01);
    }
  });
  test('butterflies live in a hollow full of flowers, and fairy rings in dark grass', () => {
    const hollows = worlds.flatMap((s) => s.landmarks.around(0, 0, 20000).filter((l) => l.kind === 'butterflies').map((l) => ({ s, l }))), // rare, so a wider look
      rings = find('fairyRing');
    expect(hollows.length).toBeGreaterThan(0);
    expect(rings.length).toBeGreaterThan(0);
    for (const { s, l } of [hollows[0], rings[0]]) {
      let n = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const cx = Math.floor(l.x / S) + i, cz = Math.floor(l.z / S) + j;
        n += s.plants.list(cx, cz, 'small').filter((p) => Math.hypot(cx * S + p.lx - l.x, cz * S + p.lz - l.z) < 20).length;
      }
      expect(n, l.kind).toBeGreaterThan(200);
    }
  });
});

describe('birds', () => {
  const draw = (s: Simulation, x: number, y: number, z: number, turns = 1) => {
    const scene = new THREE.Scene(), view = new BirdView(scene, s), at: THREE.Vector3[] = [], m = new THREE.Matrix4();
    const f: Frame = { dt: 9, t: 0, gameDt: 0.5, alpha: 1, x, y, z, dx: 0, dz: 0, origin: { x: 0, z: 0 }, daylight: 1, reach: 2500, calm: false };
    Object.assign(s.balloon, { x, y, z });
    for (let i = 0; i < turns; i++) {
      s.time += 0.5;
      f.t += 0.5;
      view.update(f);
      scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); at.push(new THREE.Vector3().setFromMatrixPosition(m)); } });
    }
    return at;
  };
  test('storks sit on their nest and circle above it, and never fly through the balloon', () => {
    const { s, l } = find('storkNest')[0];
    s.weatherOverride = 'clear';
    s.step(idle);
    const all = draw(s, l.x + 46, l.y + 18, l.z, 160), top = l.y + landmarkKind('storkNest').nest!;
    expect(all.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < 1 && Math.abs(p.y - top) < 1)).toBe(true);
    const up = all.filter((p) => p.y > top + 5 && Math.hypot(p.x - l.x, p.z - l.z) < 90);
    expect(up.length).toBeGreaterThan(100);
    for (const p of up) if (Math.abs(p.y - (l.y + 25)) < 12) expect(Math.hypot(p.x - l.x - 46, p.z - l.z)).toBeGreaterThan(12.5);
  });
  test('skylarks rise high above the flower fields', () => {
    const s = new Simulation('2'), [f] = fields(s, 4000), ground = s.land.ground(f.x, f.z);
    s.weatherOverride = 'clear';
    s.step(idle);
    const all = draw(s, f.x, ground + 200, f.z, 300), here = all.filter((p) => Math.hypot(p.x - f.x, p.z - f.z) < f.r + 15);
    expect(Math.max(...here.map((p) => p.y - ground))).toBeGreaterThan(25);
    for (const p of all) expect([p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
  });
});

describe('animals', () => {
  test('herds come by chance, and the white stag only around dawn', () => {
    const r = mulberry(5), names = (hour: number) => Array.from({ length: 4000 }, () => pickHerd(HERDS.meadow, hour, r));
    const dawn = names(6), noon = names(12), share = (all: string[][], id: string) => all.filter((h) => h.includes(id)).length / all.length;
    for (const id of ['sheep', 'hare', 'doe']) expect(share(noon, id), id).toBeGreaterThan(0.15);
    for (const id of ['bay', 'boar']) expect(share(noon, id), id).toBeLessThan(0.15);
    expect(share(noon, 'whiteStag')).toBe(0);
    expect(share(dawn, 'whiteStag')).toBeGreaterThan(0.01);
    expect(share(dawn, 'whiteStag')).toBeLessThan(0.08);
    for (const all of Object.values(HERDS)) for (const k of all) for (const [id] of k.of) expect(SPECIES[id], id).toBeDefined();
  });
  test('sheep stay in the pen of the shepherd', () => {
    const { s, l } = find('shepherd')[0];
    s.teleport(l.x + 60, l.z, 60);
    const pens = [...s.wildlife.herds].filter((h) => h.pen);
    expect(pens.length).toBeGreaterThan(0);
    for (let i = 0; i < 120 * 60; i++) s.wildlife.step(s.balloon, CFG.step);
    for (const h of pens) for (const a of h.all) expect(Math.hypot(a.x - h.pen!.x, a.z - h.pen!.z)).toBeLessThan(h.pen!.r + 0.1);
  });
  const giant = (n: number) => {
    const s = new Simulation('2');
    for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) {
      const p = s.wildlife.giantIn(i, j, n);
      if (p) return { s, p };
    }
    throw new Error('no ' + GIANTS[n].id);
  };
  test('giants come at their hour, wake as the balloon comes near, and never let it inside', () => {
    GIANTS.forEach((kind, n) => {
      if (kind.herd) return; // lives like any herd, see steppe.test.ts
      if (SPECIES[kind.id].deep) return; // swims under the balloon, see water.test.ts
      const { s, p } = giant(n), hour = (h: number) => { s.time = ((h - 8 + 24) % 24) * 50; }, here = () => [...s.wildlife.herds].find((h) => h.giant === kind);
      s.weatherOverride = 'clear';
      hour((kind.hours[1] + 1) % 24);
      s.teleport(p.x + 800, p.z, 60);
      expect(here(), kind.id).toBeUndefined();
      hour((kind.hours[0] + 2) % 24);
      s.teleport(p.x + 800, p.z, 60);
      const a = here()!.all[0];
      for (let i = 0; i < 600; i++) s.wildlife.step(s.balloon, CFG.step);
      expect([a.x, a.z]).toEqual([p.x, p.z]);
      const b = s.balloon;
      Object.assign(b, { x: p.x + 40, z: p.z, y: s.land.surface(p.x, p.z) + 1, heat: 0.6, hovering: false });
      let walked = 0;
      for (let i = 0; i < 90 * 60; i++) {
        b.x += (a.x - b.x) * 0.002;
        b.z += (a.z - b.z) * 0.002;
        const { x, z } = a;
        s.wildlife.step(b, CFG.step);
        walked += Math.hypot(a.x - x, a.z - z);
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(SPECIES[kind.id].room! + 1);
      }
      expect(walked, kind.id).toBeGreaterThan(3);
      if (a.species.swims) expect(s.land.nameAt(a.x, a.z), kind.id).toBe(kind.home); // and in shallow water, see marshes.test.ts
      else expect(s.land.ground(a.x, a.z)).toBeGreaterThan(1);
    });
  });
  test('colours of a species are ones its model has', () => {
    for (const [id, s] of Object.entries(SPECIES)) for (const c of [s.colors, ...(s.coats ?? []).map(([, more]) => more)]) for (const name of Object.keys(c ?? {})) expect(Object.keys(COATS[s.body]), `${id} ${name}`).toContain(name);
  });
  test('animals of one species differ in size and coat, the same each time', () => {
    const meet = () => {
      const s = new Simulation(1), { x, z } = s.balloon;
      return Array.from({ length: 40 }, (_, i) => s.wildlife.add(x + i * 5, z, ['arcticFox', 'viper'], mulberry(i)).all).flat();
    };
    const all = meet(), foxes = all.filter((a) => a.id === 'arcticFox'), dark = foxes.filter((a) => a.look === 1).length, [least, most] = SPECIES.arcticFox.sizes!, own = foxes.map((a) => a.size / a.species.size);
    expect(meet()).toEqual(all);
    expect(foxes.length).toBeGreaterThan(20);
    expect(dark).toBeGreaterThan(0);
    expect(dark).toBeLessThan(foxes.length / 2);
    expect(Math.min(...own)).toBeGreaterThanOrEqual(least);
    expect(Math.max(...own)).toBeLessThanOrEqual(most);
    expect(Math.max(...own) - Math.min(...own)).toBeGreaterThan(0.08);
    for (const a of all) if (a.id === 'viper') expect(a.size).toBe(SPECIES.viper.size);
  });
  test('every species has a model that stands on the ground, and all can be drawn', () => {
    for (const [id, k] of Object.entries(SPECIES)) {
      const box = new THREE.Box3().setFromObject(buildAnimal(id, k).body);
      expect(Math.abs(box.min.y) / k.size, id).toBeLessThan(0.12);
    }
    const { s, p } = giant(1), scene = new THREE.Scene(), view = new AnimalView(scene, s);
    s.weatherOverride = 'clear';
    s.time = 14 * 50;
    s.teleport(p.x + 50, p.z, 30);
    const frame: Frame = { dt: 0.016, t: 1, gameDt: 0.016, alpha: 1, x: p.x, y: 30, z: p.z, dx: 0, dz: 0, origin: { x: p.x, z: p.z }, daylight: 0, reach: 1000, calm: false };
    for (const h of Object.values(HERDS).flat()) s.wildlife.add(p.x, p.z, h.of.map(([id]) => id), mulberry(1));
    for (let i = 0; i < 30; i++) { s.step(idle); view.update(frame); }
    scene.traverse((o) => { if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count * 16; i++) expect(Number.isFinite(o.instanceMatrix.array[i])).toBe(true); });
  });
});
