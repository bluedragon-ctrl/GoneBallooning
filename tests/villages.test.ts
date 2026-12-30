import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { PLASTER, SHINGLES } from '../src/data/timber';
import { BUILDINGS, VILLAGE, VILLAGES, type BuildingId } from '../src/data/villages';
import { buildingGeometry } from '../src/render/villageView';
import { neutralHeat, newBalloon, stepFlight, type Balloon, type Ground } from '../src/sim/flight';
import { Landmarks, type Standing } from '../src/sim/landmarks';
import { Obstacles } from '../src/sim/obstacles';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { holds, toPath } from '../src/sim/villagePlan';
import { solidGap } from './solid-gap';

const LOOK = { wall: PLASTER[0], roof: SHINGLES[0] }, S = CFG.world.chunk;

describe('where villages lie', () => {
  const worlds = ['map', 'a', 'b'].map((seed) => new Simulation(seed)), all = worlds.flatMap((s) => s.villages.around(0, 0, 13000).map((v) => ({ s, v })));
  test('all three lands have some, and they stay a find', () => {
    for (const home of Object.keys(VILLAGES)) expect(all.filter(({ v }) => v.home === home).length, home).toBeGreaterThan(1);
    const cells = (3 * Math.PI * 13 ** 2) / (VILLAGE.cell / 1000) ** 2;
    expect(all.length / cells).toBeGreaterThan(0.1);
    expect(all.length / cells).toBeLessThan(0.4);
  });
  test('they are the same whichever way you come', () => {
    const v = all[0].v, again = new Simulation('map').villages.around(v.x + 90, v.z - 40, 200);
    expect(JSON.stringify(again)).toBe(JSON.stringify([v]));
  });
  test('each has 10 to 17 buildings on dry ground, apart from each other, from fields and from roads', () => {
    for (const { s, v } of all) {
      const { houses, fields, orchards, paths, small } = v.plan;
      expect(houses.length, v.id).toBeGreaterThanOrEqual(10);
      expect(houses.length, v.id).toBeLessThanOrEqual(18);
      for (const h of houses) {
        expect(s.land.ground(v.x + h.x, v.z + h.z), v.id).toBeGreaterThan(VILLAGE.dry);
        expect(Math.abs(h.y - s.land.ground(v.x + h.x, v.z + h.z)), v.id).toBeLessThan(5);
        for (const o of [...houses, ...fields, ...orchards, ...small]) if (o !== h) expect(holds(o, h.x, h.z), v.id).toBe(false);
        for (const l of paths) if (l.wide > 1) expect(toPath(l, h.x, h.z), v.id).toBeGreaterThan(3);
      }
      for (const p of [...v.trees, ...v.crops]) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeLessThan(VILLAGE.reach + 5);
      if (v.kind.clearing) expect(houses.some((h) => h.id === 'bellTower'), v.id).toBe(true);
    }
  });
  test('landmarks stay where they are without villages, and at a distance', () => {
    const s = worlds[0], alone = new Landmarks(s.land, s.rivers, new Stream('map', 'landmarks'), s.start);
    expect(s.landmarks.around(0, 0, 9000)).toEqual(alone.around(0, 0, 9000));
    for (const { s, v } of all) expect(s.landmarks.around(v.x, v.z, VILLAGE.apart), v.id).toEqual([]);
  });
  test('nothing wild grows in houses, on fields or roads, no tree in the clearings, and people have planted theirs', () => {
    for (const home of Object.keys(VILLAGES)) {
      const { s, v } = all.find((q) => q.v.home === home)!, own = new Set(['apple', 'plum', 'wheat', 'cabbage', 'sheaf', 'tuft', 'oak']);
      let planted = 0;
      for (let i = Math.floor((v.x - 200) / S); i <= (v.x + 200) / S; i++) for (let j = Math.floor((v.z - 200) / S); j <= (v.z + 200) / S; j++) for (const layer of ['big', 'small'] as const) for (const p of s.plants.list(i, j, layer)) {
        const x = i * S + p.lx - v.x, z = j * S + p.lz - v.z;
        for (const h of v.plan.houses) expect(holds(h, x, z), `${v.id} ${p.kind}`).toBe(false);
        if (own.has(p.kind)) { planted++; continue; }
        if (layer === 'big' && v.kind.clearing) expect(Math.hypot(x, z), `${v.id} ${p.kind}`).toBeGreaterThan(v.kind.clearing * 0.8);
        expect([...v.plan.fields, ...v.plan.orchards].some((f) => holds(f, x, z)) || v.plan.paths.some((l) => toPath(l, x, z) < l.wide), `${v.id} ${p.kind}`).toBe(false);
      }
      expect(planted).toBeGreaterThan(50);
    }
  });
});

test('buildings keep to the room the plan gives them, and do not cost too much', () => {
  for (const [id, make] of Object.entries(BUILDINGS)) {
    const b = make(LOOK);
    if (!b.blocks.length) continue;
    const g = buildingGeometry(b);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(Math.max(max.x, -min.x), id).toBeLessThan(b.half[0] + 1);
    expect(Math.max(max.z, -min.z), id).toBeLessThan(b.half[1] + 1);
    expect(g.attributes.position.count / 3, id).toBeLessThan(1000);
  }
});

describe('touching', () => {
  const idle = { burn: false, vent: false, lever: 0 }, vent = { ...idle, vent: true }, burn = { ...idle, burn: true };
  const flying = (o: Partial<Balloon>) => Object.assign(newBalloon(0, 0, 0), { hovering: false, heat: 0.5 }, o);
  const ids = (Object.keys(BUILDINGS) as BuildingId[]).filter((id) => BUILDINGS[id](LOOK).blocks.some((b) => !b.thin));
  test.each(ids)('the wind never pushes the balloon through one, and it gets away from its roof: %s', (id) => {
    const { blocks, half } = BUILDINGS[id](LOOK), h: Standing = { x: 0, y: 0, z: 0, turn: 0.7, stretch: 1, blocks, wide: 12 }, high = Math.max(...blocks.map((b) => b.top));
    const ground: Ground = { height: () => 0, obstacles: new Obstacles(() => [], { around: () => [], built: () => [h] }) };
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, w = { x: Math.cos(a) * 9, y: 0, z: Math.sin(a) * 9 }, side = ((i * 0.61) % 1 - 0.5) * 14, b = flying({ x: -w.x * 5 - Math.sin(a) * side, z: -w.z * 5 + Math.cos(a) * side, y: 0.5 + ((i * 0.37) % 1) * high, vx: w.x, vz: w.z });
      for (let k = 0; k < 20 * 60; k++) {
        b.heat = neutralHeat(b.y);
        const { x, y, z } = b;
        stepFlight(b, idle, w, ground, CFG.step);
        if (Math.hypot(b.x - x, b.z - z, b.y - y) > 1.2) expect.fail(`${i} jumps at ${b.x}, ${b.y}, ${b.z}`);
        if (solidGap(h, b.x, b.y + 0.6, b.z) < -0.2) expect.fail(`${i} inside at ${b.x}, ${b.y}, ${b.z}`);
      }
      const r = Math.hypot(...half) * Math.sqrt(i / 16), d = flying({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: high + 5 }), soft = { x: 3, y: 0, z: 1 };
      for (let k = 0; k < 45 * 60; k++) stepFlight(d, vent, soft, ground, CFG.step);
      expect(d.landed, `${i} at ${d.y}`).toBe(true);
      for (let k = 0; k < 45 * 60; k++) stepFlight(d, burn, soft, ground, CFG.step);
      expect(d.y, `${i} leaves`).toBeGreaterThan(80);
    }
  });
  test('a balloon that comes down anywhere in a village can leave it again', () => {
    const s = new Simulation('map'), [v] = s.villages.around(0, 0, 9000), calm = { x: 2.5, y: 0, z: -1.5 };
    for (let i = 0; i < 24; i++) {
      const x = v.x + Math.cos(i * 2.4) * 75 * Math.sqrt(i / 24), z = v.z + Math.sin(i * 2.4) * 75 * Math.sqrt(i / 24), b = flying({ x, z, y: s.land.surface(x, z) + 45 });
      for (let k = 0; k < 60 * 60; k++) stepFlight(b, vent, calm, s.ground, CFG.step);
      expect(b.landed, `${i} at ${b.x}, ${b.y}, ${b.z}`).toBe(true);
      for (let k = 0; k < 60 * 60; k++) stepFlight(b, burn, calm, s.ground, CFG.step);
      expect(b.y - s.land.surface(b.x, b.z), `${i} leaves`).toBeGreaterThan(80);
    }
  });
  test('neither camera nor eye goes through houses', () => {
    const s = new Simulation('map'), [v] = s.villages.around(0, 0, 9000), h = v.plan.houses[0];
    expect(s.landmarks.inside(v.x + h.x, h.y + 3, v.z + h.z)).toBe(true);
    expect(s.landmarks.covers(v.x + h.x, v.z + h.z)).toBe(true);
    expect(s.landmarks.covers(v.x + 230, v.z)).toBe(false);
  });
});
