import * as THREE from 'three';
import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { Chunks } from '../src/render/chunks';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

test('a shorter view keeps less land, and a longer one tells how far it is built', () => {
  const sim = new Simulation('view'), { x, z } = sim.balloon, chunks = new Chunks(new THREE.Scene(), sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 });
  chunks.grow(x, z, Infinity, 1200);
  const wide = chunks.count;
  expect(chunks.ready).toBe(1200);
  chunks.grow(x, z, Infinity, 600);
  expect(chunks.count).toBeLessThan(wide * 0.6);

  // no time left at all still does one piece of work per call, and never claims more land than there is
  let last = 0, calls = 0;
  for (; chunks.ready < 1200 && calls < 50000; calls++) {
    const before = chunks.count;
    chunks.grow(x, z, -1, 1200);
    expect(chunks.count).toBeGreaterThanOrEqual(before);
    expect(chunks.ready).toBeGreaterThanOrEqual(last);
    last = chunks.ready;
  }
  expect(calls).toBeGreaterThan(20);
  expect(chunks.ready).toBe(1200);
  expect(chunks.count).toBeGreaterThanOrEqual(Math.floor(Math.PI * (1200 / CFG.world.chunk) ** 2 * 0.9));
});
