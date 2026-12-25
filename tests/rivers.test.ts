import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import type { NearRiver, RiverPoint } from '../src/sim/rivers';
import { Simulation } from '../src/sim/simulation';

const R = CFG.rivers, SEEDS = ['11', 'a', 'b', 'c'];
const air = () => ({ x: 0, y: 0, z: 0 });
const follow = (s: Simulation, r: NearRiver, steps: number, each: (p: RiverPoint, i: number) => void, step = 25) => {
  let p: RiverPoint = r;
  for (let i = 0; i < steps; i++) each((p = s.rivers.along(r.river, p, step)), i);
  return p;
};
/** Puts the balloon level at this height, with the lever set to hold it. */
const put = (s: Simulation, x: number, z: number, y: number) => s.teleport(x, z, y - s.land.surface(x, z));

test('rivers come from the seed, and every start has some within reach', () => {
  for (const seed of SEEDS) {
    const a = new Simulation(seed), b = new Simulation(seed), { x, z } = a.balloon, near = a.rivers.near(x, z, 6000);
    b.rivers.near(x + 50000, z, 6000);
    expect(b.rivers.near(x, z, 6000)).toEqual(near);
    expect(near[0].distance).toBeLessThan(3000);
    expect(new Set(near.map((r) => r.river.family)).size).toBe(2);
  }
  const first = (seed: string) => new Simulation(seed).rivers.near(0, 0, 6000)[0].distance;
  expect(first('a')).not.toBeCloseTo(first('b'), 0);
});

test('a river blows fast along its whole way, never loops, and passes over the land', () => {
  const w = air();
  for (const seed of SEEDS) {
    const s = new Simulation(seed);
    for (const r of s.rivers.near(0, 0, 4000)) {
      const end = follow(s, r, 1600, (p) => {
        s.windAt(p.x, p.z, p.y, w, 1);
        expect(w.x * p.dx + w.z * p.dz).toBeCloseTo(R.speed, 0);
        expect(Math.abs(w.y)).toBeLessThan(7);
        expect(p.y - s.land.surface(p.x, p.z)).toBeGreaterThan(20);
        expect(p.y).toBeLessThan(CFG.flight.ceiling - R.halfHeight);
      });
      expect(Math.hypot(end.x - r.x, end.z - r.z)).toBeGreaterThan(25_000); // of 40 km flown
    }
  }
});

test('neighbours flow in opposite directions, and the two families cross at different heights', () => {
  const s = new Simulation('b'), near = s.rivers.near(0, 0, 9000);
  for (const a of near) for (const b of near) {
    const sameWay = a.dx * b.dx + a.dz * b.dz;
    if (a.river.family === b.river.family && Math.abs(a.river.line - b.river.line) === 1) expect(sameWay).toBeLessThan(0);
  }
  const height = (s.rivers as unknown as { height(f: number, x: number, z: number): number });
  for (let i = 0; i < 4000; i++) {
    const x = (i % 63) * 300, z = Math.floor(i / 63) * 300;
    expect(height.height(1, x, z) - height.height(0, x, z)).toBeGreaterThan(R.halfHeight * 1.3);
  }
});

test('away from rivers nothing changes, and their edges are soft', () => {
  const s = new Simulation('11'), plain = air(), w = air();
  let inside = 0;
  for (let i = 0; i < 60000; i++) {
    const x = (i % 300) * 30, z = Math.floor(i / 300) * 30, y = 60 + (i % 7) * 33;
    s.wind.at(x, z, y, 0, 1, plain);
    s.relief.shape(plain, x, z, y, s.sun);
    const calm = s.groundCalm(x, z, y);
    for (const k of ['x', 'y', 'z'] as const) plain[k] *= calm;
    s.windAt(x, z, y, w);
    if (s.rivers.at(x, z, y) > 0) inside++;
    else expect(w).toEqual(plain);
  }
  expect(inside / 60000).toBeGreaterThan(0.001);
  expect(inside / 60000).toBeLessThan(0.05); // narrow
  for (const r of s.rivers.near(0, 0, 6000)) {
    for (const [sx, sy] of [[1, 0], [0, 1]]) {
      const old = air();
      for (let d = -120; d <= 120; d++) {
        s.windAt(r.x - r.dz * d * sx, r.z + r.dx * d * sx, r.y + d * sy, w);
        if (d > -120) expect(Math.hypot(w.x - old.x, w.y - old.y, w.z - old.z)).toBeLessThan(4);
        Object.assign(old, w);
      }
    }
  }
});

test('a balloon drifting in at the right height is caught and carried far', () => {
  let met = 0;
  for (let n = 0; n < 24; n++) {
    const s = new Simulation('in ' + n), b = s.balloon, r = s.rivers.near(b.x, b.z, 6000)[n % 2], free = { x: 0, z: 0 };
    s.wind.at(r.x, r.z, r.y, 0, 1, free);
    const across = free.z * r.dx - free.x * r.dz, off = -Math.sign(across) * 120;
    if (Math.abs(across) < 4) continue;
    put(s, r.x - r.dz * off, r.z + r.dx * off, r.y);
    let held = 0;
    for (let i = 0; i < 60 * 60; i++) {
      s.step({ burn: false, vent: false, lever: 0 });
      if (i % 30) continue;
      const hold = s.rivers.at(b.x, b.z, b.y);
      if (hold > 0.15) held += 0.5;
      else if (held) { // hands off the burner, it may lose the height, but it is never thrown out sideways
        const q = s.rivers.near(b.x, b.z, 400).find((v) => v.river.family === r.river.family)!;
        expect(q.distance).toBeLessThan(R.halfWidth * 0.8);
        break;
      }
    }
    if (held) met++;
    if (held) expect(held).toBeGreaterThan(8);
  }
  expect(met).toBeGreaterThan(12);
});

test('minding the height keeps the balloon in a river, and climbing leaves it', () => {
  for (const seed of ['ride 1', 'ride 2', 'ride 3', 'ride 4']) {
    const s = new Simulation(seed), b = s.balloon, r = s.rivers.near(b.x, b.z, 6000)[0];
    put(s, r.x, r.z, r.y);
    let aim = r.y;
    for (let i = 0; i < 240 * 60; i++) {
      if (i % 60 === 0) {
        const q = s.rivers.near(b.x, b.z, 300).find((v) => v.river.family === r.river.family)!;
        expect(s.rivers.at(b.x, b.z, b.y)).toBeGreaterThan(0.1);
        aim = q.y + q.slope * R.speed * 3; // looks three seconds ahead
      }
      const off = aim - b.y - b.vy * 2;
      s.step({ burn: off > 8, vent: off < -8, lever: 0 });
    }
    expect(b.distance).toBeGreaterThan(5000);
    for (let i = 0; i < 25 * 60; i++) s.step({ burn: r.river.family === 0, vent: r.river.family === 1, lever: 0 });
    expect(s.rivers.at(b.x, b.z, b.y)).toBe(0);
  }
});
