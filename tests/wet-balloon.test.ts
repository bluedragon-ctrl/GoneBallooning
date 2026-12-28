import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { isWet } from '../src/sim/effects';
import { burnerStrength, levelLever, neutralHeat, stepFlight } from '../src/sim/flight';
import { parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import type { WeatherId } from '../src/data/windAndWeather';

const idle = { burn: false, vent: false, lever: 0 }, { takes, seconds } = CFG.flight.wetBalloon;

/** A balloon held at this height above the ground while the weather does its work. */
function hold(s: Simulation, weather: WeatherId, above: number, time: number) {
  s.weatherOverride = weather;
  for (let t = 0; t < time; t += CFG.step) {
    s.balloon.y = s.relief.ground(s.balloon.x, s.balloon.z) + above;
    s.step(idle);
  }
}

test('rain and storm take a tenth of the burner, after about a minute, and the balloon dries again', () => {
  const s = new Simulation(11), b = s.balloon;
  hold(s, 'clear', 150, 5);
  expect(b.load).toBe(0);
  expect(isWet(b)).toBe(false);
  hold(s, 'rain', 150, seconds / 2);
  expect(b.load).toBeGreaterThan(0.2 * takes);
  expect(b.load).toBeLessThan(0.7 * takes);
  hold(s, 'rain', 150, seconds);
  expect(b.load).toBeCloseTo(takes, 3);
  expect(isWet(b)).toBe(true);
  const loaded = new Simulation(11, parseSave(JSON.stringify(toSave(s)))!);
  expect(loaded.balloon.load).toBeCloseTo(takes, 2);
  hold(s, 'storm', 150, 20);
  expect(b.load).toBeCloseTo(takes, 3);
  hold(s, 'storm', 5, 1);
  expect(b.load).toBeCloseTo(takes, 3); // also close to the ground
  hold(s, 'clear', 150, 1.5 * seconds);
  expect(b.load).toBe(0);
});

test('the level mark counts the load, and the top wind layer stays in reach', () => {
  expect(burnerStrength(100, takes)).toBeCloseTo(0.9, 9);
  expect(levelLever(100, 0, takes)).toBeGreaterThan(levelLever(100));
  const { balloon: b } = new Simulation(11), top = CFG.wind.heights[CFG.wind.heights.length - 1];
  Object.assign(b, { y: 100, load: takes });
  for (let i = 0; i < 400 / CFG.step; i++) stepFlight(b, { ...idle, burn: true }, { x: 0, y: 0, z: 0 }, { height: () => 0 }, CFG.step);
  expect(b.y).toBeGreaterThan(top);
});

test('left alone in rain a low balloon lands softly, and a little more burner holds its height', () => {
  for (const [from, burner] of [[40, false], [40, true], [200, false]] as const) {
    const s = new Simulation(11), b = s.balloon;
    s.weatherOverride = 'rain';
    // level land and still air, so that only the load counts
    s.relief.ground = () => 0;
    s.windAt = (_x, _z, _y, out) => Object.assign(out, { x: 0, y: 0, z: 0 });
    s.ground.height = () => 0;
    s.ground.obstacles = undefined;
    Object.assign(b, { y: from, vy: 0, hovering: false, heat: neutralHeat(from), lever: levelLever(from) });
    let fastest = 0;
    for (let t = 0; t < 300; t += CFG.step) {
      if (burner) b.lever = levelLever(from, 0, b.load);
      s.step(idle);
      fastest = Math.max(fastest, -b.vy);
    }
    expect(fastest).toBeLessThan(CFG.landing.soft);
    if (burner) expect(Math.abs(b.y - from)).toBeLessThan(3);
    else if (from === 40) expect(b.landed).toBe(true);
    else expect(b.y).toBeLessThan(from - 30);
  }
});
