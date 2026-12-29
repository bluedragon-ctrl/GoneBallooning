import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { COAT } from '../src/data/balloon';
import { Coat } from '../src/render/balloonCoat';
import { Simulation } from '../src/sim/simulation';

/** A balloon over green or white land with this much lying on it. */
function over(snow: number, load: number, y = 100): Simulation {
  const s = new Simulation(11);
  Object.defineProperty(s, 'snow', { value: snow, writable: true });
  s.weather.wet = 0;
  Object.assign(s.balloon, { y, power: 0, load: load * CFG.flight.wetBalloon.takes });
  return s;
}

test('what lies on the balloon is water over green land and snow over white land', () => {
  const green = new Coat(over(0, 1)), white = new Coat(over(1, 1));
  expect([green.wet, green.snow, green.frost]).toEqual([1, 0, 0]);
  expect([white.wet, white.snow]).toEqual([0, 1]);
  const dry = new Coat(over(1, 0));
  expect([dry.wet, dry.snow]).toEqual([0, 0]);
});

test('snow turns into water slowly, also while time is skipped on the landing screen', () => {
  const s = over(1, 1), coat = new Coat(s);
  Object.assign(s, { snow: 0 });
  coat.update(COAT.turns / 2);
  expect(coat.snow).toBeCloseTo(0.5);
  expect(coat.wet).toBeCloseTo(0.5);
  s.time += COAT.turns;
  coat.update(CFG.step);
  expect(coat.snow).toBe(0);
});

test('frost comes with the height, and lower down only in the cold', () => {
  expect(new Coat(over(0, 0, CFG.flight.thinAir.high)).frost).toBe(1);
  expect(new Coat(over(0, 0)).frost).toBe(0);
  const s = over(1, 0), clear = new Coat(s).frost;
  s.weather.wet = 1;
  const storm = new Coat(s).frost;
  expect(clear).toBeGreaterThan(0);
  expect(storm).toBeGreaterThan(clear);
  expect(storm).toBeLessThan(COAT.frost.icicles[0]); // icicles belong to great heights
});
