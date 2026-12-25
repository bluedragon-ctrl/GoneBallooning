import { expect, test } from 'vitest';
import { Simulation } from '../src/sim/simulation';
import { snowLineAt, snowShare } from '../src/sim/snow';

const { land } = new Simulation('507203');
const places = Array.from({ length: 6000 }, (_, i) => ({ x: Math.cos(i * 2.4) * 160 * Math.sqrt(i), z: Math.sin(i * 2.4) * 160 * Math.sqrt(i) }));
const white = (x: number, z: number) => {
  const { h, warm } = land.at(x, z);
  return h > snowLineAt(land, x, z, warm);
};
/** Whether this holds all around a place. */
const around = (x: number, z: number, is: (x: number, z: number) => boolean) => [0, 80, 160].every((r) => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => is(x + r * Math.cos(i * 0.785), z + r * Math.sin(i * 0.785))));

test('it snows over cold land and over white mountains in milder land, and rains over green land', () => {
  const cold = places.filter(({ x, z }) => around(x, z, (a, b) => land.at(a, b).warm < 0.17));
  const peaks = places.filter(({ x, z }) => around(x, z, (a, b) => land.at(a, b).warm > 0.3 && white(a, b)));
  const green = places.filter(({ x, z }) => around(x, z, (a, b) => land.at(a, b).warm > 0.3 && land.at(a, b).h < 25));
  for (const some of [cold, peaks, green]) expect(some.length).toBeGreaterThan(5);
  for (const { x, z } of [...cold, ...peaks]) expect(snowShare(land, x, z)).toBeGreaterThan(0.9);
  for (const { x, z } of green) expect(snowShare(land, x, z)).toBe(0);
});

test('the share of snow passes through all values between rain and snow, without a jump', () => {
  let most = 0, changes = 0;
  for (let k = 0; k < 6; k++) {
    let last = snowShare(land, 0, k * 900);
    for (let x = 10; x < 12000; x += 10) {
      const now = snowShare(land, x, k * 900);
      most = Math.max(most, Math.abs(now - last));
      if (now > 0.5 !== last > 0.5) changes++;
      last = now;
    }
  }
  expect(changes).toBeGreaterThan(1);
  expect(most).toBeLessThan(0.45);
});
