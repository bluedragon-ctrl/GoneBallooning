import { expect, test } from 'vitest';
import poc from './fixtures/poc-seed-11.json';
import { Land } from '../src/sim/land';
import { createNoise } from '../src/sim/noise';
import { mulberry, type CellRandom } from '../src/sim/random';
import { layerHeight, Wind } from '../src/sim/wind';

// The POC used one noise table and one cell hash for everything. The game uses separate streams,
// so its maps differ, but with the POC's randomness plugged in every formula must agree.
const SEED = 11;
const pocCells: CellRandom = {
  cell(i, j, k = 0) {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + SEED, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
};
const noise = createNoise(mulberry(SEED));
const land = new Land(noise, pocCells);
const wind = new Wind(noise);

test('land matches the POC', () => {
  for (const s of poc.land) {
    const l = land.at(s.x, s.z);
    expect(l.h).toBeCloseTo(s.h, 9);
    expect(l.mount).toBeCloseTo(s.mount, 9);
    expect(l.warm).toBeCloseTo(s.warm, 9);
    expect(l.site[0]).toBeCloseTo(s.lake, 6);
    expect(l.site[1]).toBeCloseTo(s.marsh, 6);
    s.biome.forEach((w, i) => expect(l.biome[i]).toBeCloseTo(w, 6));
    expect(land.nameAt(s.x, s.z)).toBe(s.name);
  }
  expect(new Set(poc.land.map((s) => s.name)).size).toBeGreaterThan(6);
});

test('wind matches the POC, layer by layer: its layers were all 45 m apart', () => {
  const out = { x: 0, z: 0 };
  for (const s of poc.wind) {
    wind.at(s.x, s.z, layerHeight(Math.min(s.y / 45, 6)), s.time, s.strength, out);
    expect(out.x).toBeCloseTo(s.wx, 9);
    expect(out.z).toBeCloseTo(s.wz, 9);
  }
});
