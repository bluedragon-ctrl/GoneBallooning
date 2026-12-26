import { expect, test } from 'vitest';
import { BIOMES, SITES } from '../src/data/biomes';
import { SOARERS, STARLINGS, WISPS } from '../src/data/smallLife';
import { daylightAt, dayLife, dryness, nightLife } from '../src/sim/daylight';

test('small animals of the day and of the night take turns', () => {
  expect([daylightAt(12), daylightAt(0)]).toEqual([1, 0]);
  expect([dayLife(1, 0), nightLife(1), dayLife(0, 0), nightLife(0)]).toEqual([1, 0, 0, 1]);
  for (let h = 0; h < 24; h += 0.1) expect(Math.min(dayLife(daylightAt(h), 0), nightLife(daylightAt(h)))).toBe(0);
});

test('rain keeps the animals of the day hidden', () => {
  expect([dryness(0), dryness(0.7), dayLife(1, 0.7)]).toEqual([1, 0, 0]);
});

test('small life names places that exist', () => {
  for (const name of [STARLINGS.home, ...Object.keys(SOARERS.eagles)]) expect(BIOMES.some((b) => b.name === name), name).toBe(true);
  expect(SITES.some((s) => s.name === WISPS.home)).toBe(true);
});
