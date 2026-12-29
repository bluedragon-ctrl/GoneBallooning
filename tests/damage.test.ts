import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { DAMAGE } from '../src/data/balloon';
import { bits } from '../src/render/damageView';
import { hitCost, repairSeconds } from '../src/sim/damage';
import { newBalloon, stepFlight, type Ground } from '../src/sim/flight';
import { Obstacles } from '../src/sim/obstacles';
import { parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import { DAY_SECONDS } from '../src/sim/time';
import { lengthOf, Skip } from '../src/ui/landing';

const calm = { x: 0, y: 0, z: 0 }, idle = { burn: false, vent: false, lever: 0 };
/** Points lost by dropping onto flat ground, or water, with this speed. */
function drop(speed: number, ground: Ground = { height: () => 5 }): number {
  const b = Object.assign(newBalloon(0, 5.12, 0), { vy: -speed, heat: 0.2, lever: 0, hovering: false });
  for (let i = 0; i < 300; i++) stepFlight(b, idle, calm, ground, CFG.step);
  return DAMAGE.points - b.points;
}

test('gentle landings are free, hard ones cost by their speed, and water is softer', () => {
  expect(drop(2)).toBe(0);
  expect(drop(5)).toBeGreaterThan(7);
  expect(drop(5)).toBeLessThan(12);
  expect(drop(7)).toBeGreaterThan(2 * drop(5));
  expect(drop(7, { height: () => -20, water: () => 5 })).toBeLessThan(0.7 * drop(7));
  expect(hitCost(50)).toBe(DAMAGE.most);
});

test('branches scratch by the way through them, and trunks hurt less than rocks', () => {
  const solid = (kind: 'oak' | 'rock') => new Obstacles((i, j) => (i || j ? [] : [{ kind, x: 3, y: 0, z: 0, size: 1, r: 0 }]));
  const fly = (kind: 'oak' | 'rock', y: number, vx: number, steps: number) => {
    const b = Object.assign(newBalloon(kind === 'oak' ? 0 : -3, y, 0), { vx });
    for (let i = 0; i < steps; i++) {
      Object.assign(b, { y, vy: 0 });
      stepFlight(b, idle, { x: vx, y: 0, z: 0 }, { height: () => -2, water: () => -60, obstacles: solid(kind) }, CFG.step);
    }
    return DAMAGE.points - b.points;
  };
  expect(fly('oak', 3, 0, 600)).toBeLessThan(0.01);
  const brushed = fly('oak', 3, 3, 240);
  expect(brushed).toBeGreaterThan(0.05);
  expect(brushed).toBeLessThan(5);
  expect(fly('oak', 0.2, 12, 60)).toBeLessThan(DAMAGE.trunk + 5);
  expect(fly('rock', 0.2, 12, 90)).toBeGreaterThan(DAMAGE.trunk + 5);
});

test('a repair takes an hour for ten points, leaves no trace, and keeps what is done when it is broken off', () => {
  const sim = new Simulation('repair'), b = sim.balloon, skip = new Skip();
  b.points = 65;
  expect(repairSeconds(b)).toBeCloseTo((3.5 * DAY_SECONDS) / 24);
  sim.rest(sim.time + DAY_SECONDS / 24); // resting alone repairs nothing
  expect(b.points).toBe(65);
  const from = sim.time;
  skip.start(from, from + repairSeconds(b), false, true);
  for (let i = 0; i < 60; i++) sim.rest(skip.next(), skip.mending);
  expect(b.points).toBeGreaterThan(65);
  expect(b.points).toBeLessThan(100);
  while (skip.on) sim.rest(skip.next(), skip.mending);
  expect(b.points).toBe(100);
  expect(sim.time - from).toBeCloseTo((3.5 * DAY_SECONDS) / 24);
  expect([0.1, 1, 3.5, 10].map(lengthOf)).toEqual(['5 minutes', '1 hour', '3.5 hours', '10 hours']);
});

test('damage is part of the save, and older journeys begin whole', () => {
  const sim = new Simulation('kept');
  sim.balloon.points = 42;
  const save = toSave(sim), { points: _, ...old } = save.balloon;
  expect(new Simulation('kept', parseSave(JSON.stringify(save))!).balloon.points).toBe(42);
  expect(parseSave(JSON.stringify({ ...save, format: 4, balloon: old }))!.balloon.points).toBe(100);
  expect(parseSave(JSON.stringify({ ...save, balloon: old }))).toBeNull();
});

test('a whole balloon shows nothing, and the worst waits for the last points', () => {
  const all = bits();
  expect(all[0].below).toBe(DAMAGE.scuffed);
  expect(all.filter((b) => b.below <= DAMAGE.tattered).length).toBeGreaterThan(10);
  expect(all[all.length - 1].below).toBeGreaterThan(0);
});
