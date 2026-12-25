import { expect, test } from 'vitest';
import poc from './fixtures/poc-seed-11.json';
import { createNoise } from '../src/sim/noise';
import { mulberry } from '../src/sim/random';
import { layerHeight, Wind } from '../src/sim/wind';

// With the POC's randomness plugged in, the wind must agree with it. Its land and flight have moved on.
const noise = createNoise(mulberry(11));
const wind = new Wind(noise);

test('wind matches the POC, layer by layer: its layers were all 45 m apart', () => {
  const out = { x: 0, z: 0 };
  for (const s of poc.wind) {
    wind.at(s.x, s.z, layerHeight(Math.min(s.y / 45, 6)), s.time, s.strength, out);
    expect(out.x).toBeCloseTo(s.wx, 9);
    expect(out.z).toBeCloseTo(s.wz, 9);
  }
});
