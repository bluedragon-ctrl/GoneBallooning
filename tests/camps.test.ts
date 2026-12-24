import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { Simulation } from '../src/sim/simulation';

test('camps stand in the same places for the same seed, whichever way you come', () => {
  const a = new Simulation('camps'), b = new Simulation('camps'), { x, z } = a.balloon;
  b.camps.around(x + 9000, z - 7000, 3000);
  const all = a.camps.around(x, z, 6000);
  expect(all.length).toBeGreaterThan(10);
  expect(b.camps.around(x, z, 6000)).toEqual(all);
});

test('camps stand on dry, open ground', () => {
  const sim = new Simulation(230126), { x, z } = sim.balloon, S = CFG.world.chunk;
  for (const c of sim.camps.around(x, z, 5000)) {
    expect(c.y).toBeGreaterThan(2);
    expect(c.y).toBe(sim.land.ground(c.x, c.z));
    for (const s of sim.plants.solidsOf(Math.floor(c.x / S), Math.floor(c.z / S))) expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeGreaterThan(5);
  }
});

test('most journeys begin in view of a camp', () => {
  const near = Array.from({ length: 8 }, (_, i) => new Simulation('start ' + i)).filter((s) => s.camps.first);
  expect(near.length).toBeGreaterThanOrEqual(6);
});
