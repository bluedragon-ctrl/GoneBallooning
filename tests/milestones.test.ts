import { expect, test } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { milestones, nextMilestone } from '../src/ui/milestones';

test('milestones are close together at first, then every 50 km', () => {
  expect([0, 1, 7, 24.9, 49, 50, 99.9, 100, 730].map(nextMilestone)).toEqual([1, 5, 10, 25, 50, 100, 100, 150, 750]);
});

test('each milestone is told once, after other notices, and not again in a continued journey', () => {
  const sim = new Simulation('far'), told: string[] = [];
  const messages = { flashing: false, flash: (t: string) => { told.push(t); } };
  sim.balloon.distance = 5200;
  const tick = milestones(sim, messages);
  tick();
  expect(told).toEqual([]);
  sim.balloon.distance = 10001;
  messages.flashing = true;
  tick();
  expect(told).toEqual([]);
  messages.flashing = false;
  tick();
  tick();
  expect(told).toEqual(['10 km flown']);
});
