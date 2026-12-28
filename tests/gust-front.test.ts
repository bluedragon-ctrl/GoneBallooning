import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/windAndWeather';
import { windEffects } from '../src/sim/effects';
import { levelLever } from '../src/sim/flight';
import { Simulation } from '../src/sim/simulation';

const { before, seen, speed, wind, reaches } = CFG.gustFront, IDLE = { burn: false, vent: false, lever: 0 };

/** Beginnings of the first storms of a world. */
function stormsOf(s: Simulation, n: number): number[] {
  const out: number[] = [];
  for (let t = 0; out.length < n; t += 60) {
    const storm = s.nextStorm(t);
    if (storm && storm !== out.at(-1)) out.push(storm);
  }
  return out;
}

/** Just before the front of a storm sets out, over open ground at a height that the balloon keeps. */
function wait(seed: number, storm: number, above: number): Simulation {
  const s = new Simulation(seed), b = s.balloon;
  s.time = storm - before - seen - 1;
  Object.assign(s.weather, WEATHER.rain);
  b.y = s.land.surface(b.x, b.z) + above;
  b.lever = levelLever(b.y);
  return s;
}

test('a storm is announced, and only a storm', () => {
  const s = new Simulation(11), [storm] = stormsOf(s, 1);
  s.time = storm - 1;
  expect(s.weatherId).toBe('rain');
  expect(s.nextStorm()).toBe(storm);
  s.time = storm + 1;
  expect(s.weatherId).toBe('storm');
  expect(s.nextStorm()).toBeUndefined();
  for (let t = 0; t < 40000; t += 50) {
    s.time = t;
    if (s.weatherId !== 'rain') expect(s.nextStorm()).toBeUndefined();
  }
});

test('the front meets the balloon about a minute before the storm, carries it low down and is gone when the storm begins', () => {
  for (const seed of [11, 7, 3]) for (const storm of stormsOf(new Simulation(seed), 3)) {
    const s = wait(seed, storm, 40), w = { x: 0, y: 0, z: 0 };
    let from = 0, to = 0, fastest = 0;
    while (s.time < storm + 2) {
      s.balloon.y = Math.max(s.balloon.y, s.land.surface(s.balloon.x, s.balloon.z) + 40);
      s.balloon.y = Math.min(s.balloon.y, s.land.surface(s.balloon.x, s.balloon.z) + 45);
      const { x, z, y } = s.balloon, above = y - s.relief.ground(x, z);
      s.step(IDLE);
      const share = s.gustFront.share(x, z, above);
      if (share > 0.5) {
        from ||= storm - s.time;
        to = storm - s.time;
        if (s.rivers.at(x, z, y) === 0) expect(windEffects(s, x, z, y)[0]).toBe('gustFront');
        s.windAt(x, z, y, w);
        fastest = Math.max(fastest, Math.hypot(w.x, w.z));
      }
    }
    expect(from).toBeGreaterThan(before - 25);
    expect(from).toBeLessThan(before + 20);
    expect(from - to).toBeGreaterThan(8);
    expect(from - to).toBeLessThan(40);
    expect(to).toBeGreaterThan(5);
    expect(fastest).toBeGreaterThan(6);
    expect(s.gustFront.on).toBe(false);
  }
}, 60000);

test('it is weak at the ground, ends higher up, and is level wind only', () => {
  const [storm] = stormsOf(new Simulation(11), 1), s = wait(11, storm, 40), w = { x: 0, y: 0, z: 0 }, b = s.balloon;
  while (s.gustFront.share(b.x, b.z, 0) < 0.99) s.step(IDLE);
  const { x, z } = b, ground = s.land.surface(x, z), base = s.relief.ground(x, z);
  expect(s.gustFront.share(x, z, reaches[1])).toBe(0);
  const with_ = [0, 3, 40, 150].map((up) => ({ ...s.windAt(x, z, ground + up, w) }));
  s.gustFront.forget();
  const without = [0, 3, 40, 150].map((up) => ({ ...s.windAt(x, z, ground + up, w) }));
  with_.forEach((a, i) => expect(a.y).toBeCloseTo(without[i].y));
  expect(Math.hypot(with_[0].x, with_[0].z)).toBeLessThan(0.5 * wind);
  expect(Math.hypot(with_[2].x, with_[2].z)).toBeGreaterThan(Math.hypot(with_[0].x, with_[0].z));
  if (ground + 150 - base >= reaches[1]) expect(with_[3]).toEqual(without[3]);
  expect(speed).toBeGreaterThan(wind); // or it would never leave a balloon behind
});

test('loading a journey, skipping time and the weather of the debug panel do no harm', () => {
  const [storm] = stormsOf(new Simulation(11), 1), s = wait(11, storm, 40), b = s.balloon;
  while (s.gustFront.share(b.x, b.z, 40) < 0.99) s.step(IDLE);
  const t = s.time;
  s.time = 0;
  s.step(IDLE);
  expect(s.gustFront.on).toBe(false);
  s.time = t;
  s.step(IDLE);
  expect(s.gustFront.share(b.x, b.z, 40)).toBeGreaterThan(0.5);
  s.weatherOverride = 'storm';
  s.step(IDLE);
  expect(s.gustFront.on).toBe(false);
  s.rest(storm - 20);
  s.weatherOverride = null;
  s.rest(storm + 5);
  expect(s.gustFront.on).toBe(false);
});
