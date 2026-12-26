import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GroundMist } from '../src/render/groundMist';
import { greenHour, MarshAir } from '../src/sim/marshAir';
import { Simulation } from '../src/sim/simulation';
import { Stream } from '../src/sim/random';
import { DAY_SECONDS } from '../src/sim/time';

const air = new MarshAir(new Stream('mist', 'marsh air')), hour = DAY_SECONDS / 24, noon = (12 - CFG.time.startHour) * hour;

test('mist is green in about one night of eight, and stays so until morning', () => {
  let green = 0, whole = 0, all = 0;
  for (let n = 0; n < 60; n++) for (let k = 0; k < 60; k++) {
    const x = (k % 8) * 13700 - 40000, z = Math.floor(k / 8) * 12900 - 40000, t = noon + n * DAY_SECONDS, g = air.green(t + 9 * hour, x, z);
    expect(air.green(t + 17 * hour, x, z)).toBe(g);
    green += g;
    if (g > 0) { // the same 300 m farther, for most
      all++;
      if (g === 1 && air.green(t + 9 * hour, x + 300, z) === 1) whole++;
    }
  }
  expect(green / 3600).toBeGreaterThan(0.095);
  expect(green / 3600).toBeLessThan(0.155);
  expect(whole / all).toBeGreaterThan(0.7);
});

test('green mist comes late in the evening and is gone at dawn', () => {
  for (const h of [0, 1, 3]) expect(greenHour(h)).toBe(1);
  for (const h of [5, 6, 12, 18, 21.5]) expect(greenHour(h)).toBe(0);
  expect(greenHour(22.5)).toBeGreaterThan(0.1);
});

test('only great marshes turn green, and the map follows when the night changes', () => {
  const sim = new Simulation('3'), mist = new GroundMist(sim.land), at = { x: 0, y: 0, z: 0, w: 0 }, x = -7000, z = 14500;
  mist.fill(x, z);
  mist.at(x, z, at);
  expect(at.z).toBeGreaterThan(0.9);
  expect(at.w).toBe(0);
  mist.green = () => 1;
  mist.fill(x, z);
  mist.at(x, z, at);
  expect(at.w).toBeGreaterThan(0.9);
  let dry = 0;
  for (let i = 0; i < 400; i++) {
    const r = 100 * Math.sqrt(i), px = x + r * Math.cos(i * 2.4), pz = z + r * Math.sin(i * 2.4);
    mist.at(px, pz, at);
    expect(at.w).toBeLessThanOrEqual(at.z + 0.001);
    if (at.z === 0) dry++;
  }
  expect(dry).toBeGreaterThan(5);
});
