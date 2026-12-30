import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { LANDMARKS, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { neutralHeat, newBalloon, stepFlight, type Balloon, type Ground } from '../src/sim/flight';
import { heightOf, type Landmark } from '../src/sim/landmarks';
import { Obstacles } from '../src/sim/obstacles';
import { solidGap } from './solid-gap';

const IDS = Object.keys(LANDMARKS) as LandmarkId[];
/** Every kind, and once more those that are sometimes built in another way. */
const WAYS: [LandmarkId, string][] = IDS.flatMap((id): [LandmarkId, string][] => [[id, ''], ...(landmarkKind(id).other ? [[id, ', the other way'] as [LandmarkId, string]] : [])]);
const idle = { burn: false, vent: false, lever: 0 }, vent = { ...idle, vent: true }, burn = { ...idle, burn: true };

describe('touching', () => {
  const alone = (kind: LandmarkId, other = false): { l: Landmark; ground: Ground } => {
    const l: Landmark = { id: 't', kind, x: 0, y: 0, z: 0, turn: 0.7, stretch: 1, ...(other && { other }) };
    return { l, ground: { height: () => 0, obstacles: new Obstacles(() => [], { around: () => [l] }) } };
  };
  const flying = (o: Partial<Balloon>) => Object.assign(newBalloon(0, 0, 0), { hovering: false, heat: 0.5 }, o);
  test.each(WAYS)('the wind never pushes the balloon through one, from any side or height, and never jerks it: %s%s', (kind, other) => {
    const { l, ground } = alone(kind, !!other);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, y = 1 + (i * 0.37 % 1) * heightOf(kind), side = ((i * 0.61) % 1 - 0.5) * 30, w = { x: Math.cos(a) * 9, y: 0, z: Math.sin(a) * 9 };
      const b = flying({ x: -w.x * 12 - Math.sin(a) * side, z: -w.z * 12 + Math.cos(a) * side, y, vx: w.x, vz: w.z });
      for (let k = 0; k < 40 * 60; k++) {
        b.heat = neutralHeat(b.y);
        const { x, y: py, z } = b;
        stepFlight(b, idle, w, ground, CFG.step);
        if (Math.hypot(b.x - x, b.z - z, b.y - py) > 1.2) expect.fail(`${kind} ${i} jumps ${Math.hypot(b.x - x, b.z - z, b.y - py)} at ${b.x}, ${b.y}, ${b.z}`);
        if (solidGap(l, b.x, b.y + 0.6, b.z) < -0.2) expect.fail(`${kind} ${i} inside at ${b.x}, ${b.y}, ${b.z}`);
      }
    }
  });
  test.each(WAYS)('a balloon that drops onto one or rises under one always gets away again: %s%s', (kind, other) => {
    const { l, ground } = alone(kind, !!other);
    for (let i = 0; i < 16; i++) {
      const r = landmarkKind(kind).radius * Math.sqrt(i / 16), b = flying({ x: Math.cos(i * 2.4) * r, z: Math.sin(i * 2.4) * r, y: heightOf(kind) + 5 }), w = { x: 3, y: 0, z: 1 };
      for (let k = 0; k < 60 * 60; k++) stepFlight(b, vent, w, ground, CFG.step);
      expect(b.landed, `${kind} ${i} at ${b.y}`).toBe(true);
      expect(solidGap(l, b.x, b.y + 0.6, b.z), `${kind} ${i}`).toBeGreaterThan(-0.2);
      for (let k = 0; k < 60 * 60; k++) stepFlight(b, burn, w, ground, CFG.step);
      expect(b.y, `${kind} ${i} leaves`).toBeGreaterThan(100);
    }
  });
  test('the balloon can land and anchor on top of the table rock', () => {
    const { ground } = alone('table'), b = flying({ y: 82, heat: 0.45 });
    for (let k = 0; k < 20 * 60; k++) stepFlight(b, vent, { x: 1, y: 0, z: 0 }, ground, CFG.step);
    expect(b.landed).toBe(true);
    expect(b.y).toBeCloseTo(48.5, 6);
  });
  test('it fits through the rock arch', () => {
    const { ground } = alone('arch'), a = 0.7, w = { x: Math.sin(a) * 6, y: 0, z: Math.cos(a) * 6 }, b = flying({ x: -w.x * 12, z: -w.z * 12, y: 14 });
    for (let k = 0; k < 30 * 60; k++) {
      b.heat = neutralHeat(b.y);
      stepFlight(b, idle, w, ground, CFG.step);
      expect(b.jolt).toBe(0);
    }
    expect(b.x * w.x + b.z * w.z).toBeGreaterThan(300);
  });
  test('it fits between the river guardians', () => {
    const { ground } = alone('guardians'), a = 0.7, w = { x: Math.sin(a) * 6, y: 0, z: Math.cos(a) * 6 };
    for (const y of [12, 30, 45]) {
      const b = flying({ x: -w.x * 12, z: -w.z * 12, y });
      for (let k = 0; k < 30 * 60; k++) {
        b.heat = neutralHeat(b.y);
        stepFlight(b, idle, w, ground, CFG.step);
        expect(b.jolt).toBe(0);
      }
      expect(b.x * w.x + b.z * w.z).toBeGreaterThan(300);
    }
  });
  test('it fits through the gate of the city of blue domes, and lands in its court and in that of the fortress', () => {
    const c = Math.cos(0.7), s = Math.sin(0.7), at = (x: number, z: number) => ({ x: x * c + z * s, z: -x * s + z * c });
    const { ground } = alone('domedCity'), from = at(0, 80), b = flying({ ...from, y: 5 }), w = { x: -s * 5, y: 0, z: -c * 5 };
    for (let k = 0; k < 13 * 60; k++) {
      b.heat = neutralHeat(b.y);
      stepFlight(b, idle, w, ground, CFG.step);
      expect(b.jolt).toBe(0);
    }
    expect(b.x * s + b.z * c).toBeLessThan(30); // behind the gate
    for (const [kind, x, z] of [['domedCity', 0, 18], ['fortress', 9, 8]] as const) {
      const down = flying({ ...at(x, z), y: 40, heat: 0.45 }), { ground: floor } = alone(kind);
      for (let k = 0; k < 40 * 60; k++) stepFlight(down, vent, { x: 0, y: 0, z: 0 }, floor, CFG.step);
      expect(down.landed, kind).toBe(true);
      expect(down.y, kind).toBeLessThan(0.3);
    }
  });
  test('the crown of the giant tree slows the balloon and lets it through', () => {
    const { ground } = alone('giantTree'), b = flying({ x: -50, y: 78, z: 4, vx: 8 });
    let slowest = 9;
    for (let k = 0; k < 150 * 60; k++) {
      b.y = 78;
      b.vy = 0;
      stepFlight(b, idle, { x: 8, y: 0, z: 0 }, ground, CFG.step);
      slowest = Math.min(slowest, Math.hypot(b.vx, b.vz));
    }
    expect(slowest).toBeLessThan(3);
    expect(b.x).toBeGreaterThan(60);
  });
});
