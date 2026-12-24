import type { BufferAttribute } from 'three';
import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { terrain } from '../src/render/terrain';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

test('chunks fill their square exactly at every detail, so no gaps open between them', () => {
  const sim = new Simulation('borders'), cells = new Stream(sim.seed, 'terrain'), S = CFG.world.chunk;
  for (const [cx, cz] of [[0, 0], [-7, 12], [40, -3]]) for (const lod of [0, 1, 2]) {
    const p = terrain(sim.land, cells, cx, cz, lod).geometry.attributes.position as BufferAttribute;
    let area = 0;
    for (let i = 0; i < p.count; i++) for (const v of [p.getX(i), p.getZ(i)]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(S);
    }
    // seen from above, the triangles cover the whole square once; the upright border walls add nothing
    for (let i = 0; i < p.count; i += 3) {
      const ax = p.getX(i + 1) - p.getX(i), az = p.getZ(i + 1) - p.getZ(i), bx = p.getX(i + 2) - p.getX(i), bz = p.getZ(i + 2) - p.getZ(i);
      area += Math.abs(ax * bz - az * bx) / 2;
    }
    expect(area).toBeCloseTo(S * S, 0);
  }
});
