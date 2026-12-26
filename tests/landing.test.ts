import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { PLANT_KINDS, PLANTS, type PlantKind } from '../src/data/plants';
import { PLANT_GEOMETRY } from '../src/render/plants/models';
import { neutralHeat, newBalloon, stepFlight, type Balloon, type Ground } from '../src/sim/flight';
import { Obstacles } from '../src/sim/obstacles';
import type { Solid } from '../src/sim/plants';
import { parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';

const idle = { burn: false, vent: false, lever: 0 }, vent = { ...idle, vent: true }, burn = { ...idle, burn: true };
const field: Ground = { height: () => 0 }, lake: Ground = { height: () => -5 };
const wind = (x: number) => ({ x, y: 0, z: 0 });
const go = (b: Balloon, seconds: number, input = idle, w = wind(0), ground = field, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    stepFlight(b, input, w, ground, CFG.step);
    each?.();
  }
};
const flying = (o: Partial<Balloon> = {}) => Object.assign(newBalloon(0, 0.1, 0), { hovering: false, heat: 0.5 }, o);
const among = (...solids: Partial<Solid>[]): Ground => ({
  height: () => 0,
  obstacles: new Obstacles((i, j) => (i === 0 && j === 0 ? solids.map((s) => ({ x: 50, z: 50, y: 0, r: 1, size: 1, kind: 'pine' as PlantKind, ...s })) : [])),
});

describe('ground', () => {
  test('a cold balloon stays put, a light one is dragged by the wind', () => {
    const cold = flying({ heat: 0.2, lever: 0 }), light = flying({ heat: neutralHeat(0) - 0.01 });
    go(cold, 20, idle, wind(4));
    expect([cold.landed, cold.x]).toEqual([true, 0]);
    go(light, 3, idle, wind(4));
    expect(light.x).toBeGreaterThan(1);
  });
  test('a hard landing bounces and is felt, a soft one is not', () => {
    const top = (vy: number) => {
      const b = flying({ y: 0.2, vy, heat: 0.4 });
      let high = 0, jolt = 0;
      go(b, 3, vent, wind(0), field, () => {
        jolt = Math.max(jolt, b.jolt);
        if (jolt) high = Math.max(high, b.y);
      });
      expect(b.landed).toBe(true);
      return { high, jolt };
    };
    expect(top(-6).high).toBeGreaterThan(0.3);
    expect(top(-6).jolt).toBeGreaterThan(5);
    expect(top(-1).jolt).toBe(0);
  });
  test('the anchor holds a hot balloon in a storm, and letting go takes off', () => {
    const b = flying({ vx: 5, anchored: true });
    go(b, 2, idle, wind(12));
    const { x } = b;
    go(b, 20, burn, wind(12));
    expect([b.x, b.y, b.landed]).toEqual([x, 0.1, true]);
    b.anchored = false;
    go(b, 5, burn, wind(12));
    expect(b.landed).toBe(false);
    expect(b.y).toBeGreaterThan(5);
  });
  test('on water it floats, drifts slower than the wind, never counts as landed, and can leave', () => {
    const b = flying({ heat: 0.3, lever: 0 });
    go(b, 30, idle, wind(4), lake);
    expect([b.floating, b.landed]).toEqual([true, false]);
    expect(b.vx).toBeGreaterThan(0.5);
    expect(b.vx).toBeLessThan(2.5);
    go(b, 10, burn, wind(4), lake);
    expect(b.y).toBeGreaterThan(5);
  });
});

describe('trees and rocks', () => {
  test('the plant that holds the balloon most is known, so that its own leaves fly off', () => {
    const things = among({ kind: 'cherry', x: 50 }, { kind: 'beech', x: 62 }, { kind: 'rock', x: 45 }).obstacles!, at = (x: number, y: number) => {
      things.branches(flying({ x, y, z: 50 }));
      return things.brushed?.kind;
    };
    expect([at(50, 6), at(62, 12), at(80, 12), at(50, 60)]).toEqual(['cherry', 'beech', undefined, undefined]);
  });
  test('branches slow the balloon but let it through and out', () => {
    const wood = among({ z: 51.3 }), b = flying({ x: 44, y: 3, z: 50, vx: 4 });
    let slowest = 9;
    go(b, 25, idle, wind(4), wood, () => {
      b.y = 3; // held level, only the way through counts here
      b.vy = 0;
      if (b.x < 53) slowest = Math.min(slowest, b.vx);
    });
    expect(slowest).toBeLessThan(2.5);
    expect(b.x).toBeGreaterThan(60);
    const caught = flying({ x: 50.9, y: 3, z: 50.9 });
    go(caught, 12, burn, wind(0), wood);
    expect(caught.y).toBeGreaterThan(12);
  });
  test('trunks and rocks are never entered, and hits are felt', () => {
    for (const kind of ['pine', 'rock'] as const) {
      const size = 2, wood = among({ kind, size }), b = flying({ x: 42, z: 50.1, vx: 8, heat: neutralHeat(0) - 0.002, lever: 0.5 });
      const solid = (kind === 'rock' ? PLANTS.rock.shape!.wide : PLANTS.pine.shape!.trunk) * size + 0.84;
      let jolt = 0;
      go(b, 8, idle, wind(5), wood, () => {
        b.heat = neutralHeat(0) - 0.002; // light, but it stays down
        expect(Math.hypot(b.x - 50, b.z - 50), kind).toBeGreaterThan(solid);
        jolt = Math.max(jolt, b.jolt);
      });
      expect(jolt, kind).toBeGreaterThan(0.5);
    }
  });
  test('the basket can stand on a big rock', () => {
    const b = flying({ x: 50, y: 8, z: 50, heat: 0.45 });
    go(b, 15, vent, wind(0), among({ kind: 'rock', size: 2 }));
    expect(b.y).toBeCloseTo(PLANTS.rock.shape!.top * 2, 6);
    expect(b.landed).toBe(true);
  });
  test('solid shapes match the drawn plants', () => {
    for (const kind of PLANT_KINDS) {
      const s = PLANTS[kind].shape;
      if (!s) continue;
      const g = PLANT_GEOMETRY[kind].near;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(Math.abs(max.y - s.top), kind + ' top').toBeLessThan(0.35);
      expect(Math.abs(Math.max(max.x - (s.off ?? 0), max.z, (s.off ?? 0) - min.x, -min.z) - s.wide), kind + ' width').toBeLessThan(0.55);
    }
  });
});

describe('in a real world', () => {
  test('wind is calmer at the ground and untouched higher up', () => {
    const s = new Simulation('calm'), low = { x: 0, y: 0, z: 0 }, high = { ...low }, { x, z } = s.balloon, h = s.land.surface(x, z);
    s.windAt(x, z, h, low);
    s.windAt(x, z, h + CFG.groundCalm.top, high);
    expect(Math.hypot(low.x, low.z)).toBeLessThan(0.6 * Math.hypot(high.x, high.z));
    expect(s.groundCalm(x, z, h + CFG.groundCalm.top)).toBe(1);
  });
  test('the ground calms the wind everywhere, also at cliffs', () => {
    const s = new Simulation(11);
    for (let i = 0; i < 60000; i++) {
      const x = (i % 245) * 47 - 5700, z = Math.floor(i / 245) * 43 - 5200;
      if (Math.abs(s.groundCalm(x, z, s.land.surface(x, z)) - CFG.groundCalm.left) > 1e-9) expect.fail(`not calm at ${x}, ${z}`);
    }
  });
  test('venting anywhere ends at rest, the anchor holds, and every place can be left again', { timeout: 120_000 }, () => {
    const s = new Simulation(11);
    let landed = 0, wooded = 0; // places where branches were in the way
    for (let i = 0; i < 60; i++) {
      s.teleport(Math.cos(i * 2.4) * i * 90, Math.sin(i * 2.4) * i * 90, 40);
      const b = s.balloon;
      let brushed = false;
      for (let k = 0; k < 40 * 60; k++) {
        s.step(vent);
        brushed ||= b.branches > 0.2;
        for (const v of [b.x, b.y, b.z, b.vx, b.vy, b.vz]) expect(Number.isFinite(v)).toBe(true);
      }
      expect(b.landed || b.floating, 'place ' + i).toBe(true);
      if (brushed) wooded++;
      if (s.toggleAnchor()) {
        landed++;
        for (let k = 0; k < 120; k++) s.step(idle);
        const { x, z } = b;
        for (let k = 0; k < 600; k++) s.step(idle);
        expect([b.x, b.z]).toEqual([x, z]);
        s.toggleAnchor();
      } else expect(b.floating).toBe(true);
      const from = b.y;
      for (let k = 0; k < 20 * 60; k++) s.step(burn);
      expect(b.y - from, 'leaving place ' + i).toBeGreaterThan(20);
    }
    expect(landed).toBeGreaterThan(30);
    expect(wooded).toBeGreaterThan(4);
  });
  test('an anchored balloon is saved, and older saves open without an anchor', () => {
    const s = new Simulation('save'), b = s.balloon;
    for (let k = 0; k < 60 * 60 && !b.landed; k++) s.step(vent);
    expect(s.toggleAnchor()).toBe(true);
    const save = toSave(s), again = new Simulation('', parseSave(JSON.stringify(save))!);
    for (let k = 0; k < 600; k++) [s, again].forEach((v) => v.step(idle));
    expect(again.balloon.anchored).toBe(true);
    expect(again.balloon.x).toBeCloseTo(b.x, 6);
    const { anchored, ...old } = save.balloon;
    expect(parseSave(JSON.stringify({ ...save, format: 2, balloon: old }))!.balloon.anchored).toBe(false);
    expect(parseSave(JSON.stringify({ ...save, balloon: old }))).toBeNull();
  });
});
