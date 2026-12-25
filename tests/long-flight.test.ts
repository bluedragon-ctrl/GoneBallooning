import * as THREE from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { CFG } from '../src/config';
import { Chunks } from '../src/render/chunks';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

afterEach(() => vi.restoreAllMocks());

test('a 60 minute flight in one direction keeps memory flat', () => {
  // Counts what lives on the graphics card: everything made and not yet disposed.
  const live = new Set<object>();
  const set = THREE.BufferGeometry.prototype.setAttribute;
  vi.spyOn(THREE.BufferGeometry.prototype, 'setAttribute').mockImplementation(function (this: THREE.BufferGeometry, name, attribute) {
    if (!live.has(this)) {
      live.add(this);
      this.addEventListener('dispose', () => live.delete(this));
    }
    return set.call(this, name, attribute);
  });

  const sim = new Simulation('long way'), scene = new THREE.Scene(), b = sim.balloon;
  const chunks = new Chunks(scene, sim.land, sim.plants, new Stream(sim.seed, 'terrain'), { x: 0, z: 0 });
  const samples: { chunks: number; geometries: number; objects: number; cells: number; solids: number; herds: number }[] = [];
  const minutes = 60, startX = b.x;
  for (let s = 0; s < minutes * 60; s++) {
    for (let i = 0; i < 60; i++) {
      sim.step({ burn: false, vent: false, lever: 0 });
      b.x += 20 * CFG.step; // a steady push, only so that the test goes one way
      b.heat = 0.6;
    }
    if (s % 5 === 0) chunks.grow(b.x, b.z, Infinity, CFG.world.view);
    if (s % 60 === 59) samples.push({ chunks: chunks.count, geometries: live.size, objects: scene.children.length, cells: sim.wildlife.trackedCells, solids: sim.plants.cached, herds: sim.wildlife.herds.size });
  }
  expect(b.x - startX).toBeGreaterThan(20_000);
  const most = (from: number, to: number, k: keyof (typeof samples)[0]) => Math.max(...samples.slice(from, to).map((v) => v[k]));
  for (const k of Object.keys(samples[0]) as (keyof (typeof samples)[0])[]) {
    expect(most(40, 60, k), k).toBeLessThanOrEqual(most(0, 20, k) * 1.3 + 3);
  }
  expect(most(0, 60, 'geometries')).toBeLessThan(most(0, 60, 'chunks') + 20);
  for (const ch of scene.children) expect(Math.abs(ch.position.x - b.x)).toBeLessThan(CFG.world.view + 7 * CFG.world.chunk); // far land stands in blocks of 4 chunks, placed by their corner
}, 180_000);
