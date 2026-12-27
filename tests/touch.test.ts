import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { Simulation } from '../src/sim/simulation';
import { towards } from '../src/ui/input';

test('the burner slider moves the lever as gradually as the keys, and stops where it points', () => {
  const sim = new Simulation('slider'), { balloon } = sim, target = 0.7312;
  balloon.lever = 0.4;
  let steps = 0;
  while (Math.abs(balloon.lever - target) > 1e-6 && steps < 1000) {
    const before = balloon.lever;
    sim.step({ burn: false, vent: false, lever: towards(target, balloon.lever) });
    expect(Math.abs(balloon.lever - before)).toBeLessThanOrEqual(CFG.flight.leverSpeed * CFG.step + 1e-9);
    steps++;
  }
  expect(steps * CFG.step).toBeCloseTo((target - 0.4) / CFG.flight.leverSpeed, 1);
});
