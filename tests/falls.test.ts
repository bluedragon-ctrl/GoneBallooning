import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GENERATOR } from '../src/data/generator';
import { terrain } from '../src/render/terrain';
import { newBalloon, stepFlight } from '../src/sim/flight';
import { shoreOf } from '../src/sim/falls';
import { TAU } from '../src/sim/math';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { levelsOf } from '../src/sound/levels';

const G = GENERATOR.waterfalls, S = CFG.world.chunk, idle = { burn: false, vent: false, lever: 0 };
const worlds = ['1', '2', '3', '4'].map((seed) => new Simulation(seed)), all = worlds.flatMap((s) => s.land.falls.within(0, 0, 9000).map((c) => ({ s, c })));
const falls = all.flatMap(({ s, c }) => c.falls.map((f) => ({ s, c, f }))), lakes = all.flatMap(({ s, c }) => (c.tarn ? [{ s, c, t: c.tarn }] : []));

test('there are falls of all sizes, a few very high ones, and mountain lakes', () => {
  const high = falls.map(({ f }) => f.top - f.foot);
  expect(all.length).toBeGreaterThan(30);
  expect(lakes.length).toBeGreaterThan(12);
  expect(Math.min(...high)).toBeGreaterThanOrEqual(G.least);
  expect(Math.max(...high)).toBeLessThanOrEqual(G.high.drop + 0.01);
  expect(high.filter((h) => h < 25).length).toBeGreaterThan(high.length * 0.3);
  const great = high.filter((h) => h > 60).length;
  expect(great).toBeGreaterThan(1);
  expect(great).toBeLessThan(high.length * 0.15);
});

test('water never runs uphill, lies in its bed, and ends in a river or lake', () => {
  for (const { s, c } of all) {
    const { steps } = c, last = steps[steps.length - 1];
    steps.forEach((p, i) => {
      if (i) expect(p.y).toBeLessThanOrEqual(steps[i - 1].y + 1e-6);
      if (c.falls.some((f) => Math.abs(f.step - i) < 2)) return;
      expect(s.land.ground(p.x, p.z), `${s.seed} ${p.x} ${p.z}`).toBeLessThan(p.y - 0.3);
    });
    expect(last.y).toBe(0);
    expect(s.land.ground(last.x, last.z)).toBeLessThan(0);
  }
});

test('no bank dams the water where a stream runs out into its river or lake', () => {
  let open = 0;
  for (const { s, c } of all) {
    const [before, last] = c.steps.slice(-2), ahead = Math.atan2(last.z - before.z, last.x - before.x);
    for (let a = -1.5; a <= 1.5; a += 0.25) for (let d = 0; d < last.half + 12; d += 2) {
      const x = last.x + Math.cos(ahead + a) * d, z = last.z + Math.sin(ahead + a) * d;
      if (s.land.bare.at(x, z).h > -0.2) continue;
      open++;
      expect(s.land.ground(x, z), `${s.seed} ${x} ${z}`).toBeLessThan(0);
    }
  }
  expect(open).toBeGreaterThan(all.length * 20);
});

test('the shore of a mountain lake is higher than its water, but for the outlet', () => {
  let open = 0;
  for (const { s, t, c } of lakes) {
    expect(s.land.nameAt(t.x, t.z)).toBe('Mountain lake');
    expect(s.land.surface(t.x, t.z)).toBe(t.y);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU, out = [2, 4, 6, 8, 10].map((d) => shoreOf(t, a) + d), x = t.x + Math.cos(a) * out[2], z = t.z + Math.sin(a) * out[2];
      if (Math.max(...out.map((d) => s.land.ground(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d))) > t.y) continue;
      open++;
      expect(Math.min(...c.steps.map((p) => Math.hypot(p.x - x, p.z - z)))).toBeLessThan(18);
    }
  }
  expect(open / lakes.length).toBeLessThan(9);
});

test('they are the same whatever was looked at before', () => {
  const { s: { seed }, c } = all[0], fresh = new Simulation(seed), [again] = fresh.land.falls.within(c.x, c.z, 1).filter((o) => o.x === c.x);
  expect(again).toEqual(c);
  const { x, z } = c.steps[3], h = fresh.land.ground(x, z);
  fresh.land.ground(x + 9000, z);
  expect(fresh.land.ground(x, z)).toBe(h);
});

test('nothing grows or stands in the water or on the cliffs, and no trees on carved walls', () => {
  for (const { s, c } of all.slice(0, 25)) for (const [i, j] of new Set(c.steps.map((p) => [Math.floor(p.x / S), Math.floor(p.z / S)] as const))) {
    for (const p of s.plants.solidsOf(i, j)) expect(s.land.falls.near(p.x, p.z, -1)).toBe(false);
  }
  for (const { s, c } of all) for (const l of s.landmarks.around(c.x, c.z, c.r)) expect(s.land.falls.near(l.x, l.z, 0), l.kind).toBe(false);
});

describe('the balloon', () => {
  test('floats on a mountain lake, at its height', () => {
    const { s: { seed }, t } = lakes[0], s = new Simulation(seed);
    s.teleport(t.x, t.z, 3);
    const b = s.balloon;
    for (let i = 0; i < 25 * 60; i++) stepFlight(b, { ...idle, vent: true }, { x: 0, y: 0, z: 0 }, s.ground, CFG.step);
    expect(b.floating).toBe(true);
    expect(b.landed).toBe(false);
    expect(Math.abs(b.y - t.y)).toBeLessThan(0.3);
  });
  test('bumps into the cliff behind a fall and is not lifted onto it', () => {
    for (const { s: { seed }, f } of falls.filter(({ f }) => f.top - f.foot > 22).slice(0, 8)) {
      const s = new Simulation(seed), b = newBalloon(f.x + f.dx * 14, f.foot + 4, f.z + f.dz * 14);
      let before = b.y, jump = 0;
      for (let i = 0; i < 20 * 60; i++) {
        stepFlight(b, idle, { x: -6 * f.dx, y: 0, z: -6 * f.dz }, s.ground, CFG.step);
        jump = Math.max(jump, b.y - before);
        before = b.y;
        const off = (b.x - f.x) * f.dx + (b.z - f.z) * f.dz;
        if (b.y < f.top - 14) expect(off).toBeGreaterThan(0.5);
      }
      expect(jump).toBeLessThan(1.1);
    }
  });
});

test('the drawn ground stays below the water, near and far', () => {
  for (const { s, c } of all.slice(0, 12)) {
    const cells = new Stream(s.seed, 'terrain'), done = new Set<string>();
    for (const p of c.steps.slice(0, -3)) {
      const i = Math.floor(p.x / S), j = Math.floor(p.z / S), key = i + ',' + j;
      if (done.has(key)) continue;
      done.add(key);
      const { position: q } = terrain(s.land, cells, i, j, 0), inside = c.steps.filter((o) => o.y > 0.5 && Math.floor(o.x / S) === i && Math.floor(o.z / S) === j && !c.falls.some((f) => Math.abs(c.steps.indexOf(o) - f.step) < 2));
      let hidden = 0;
      for (const o of inside) {
        const x = o.x - i * S, z = o.z - j * S;
        for (let k = 0; k < CFG.world.grid ** 2 * 18; k += 9) {
          const [ax, ay, az, bx, by, bz, dx, dy, dz] = q.subarray(k, k + 9), n = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz);
          const u = ((bz - dz) * (x - dx) + (dx - bx) * (z - dz)) / n, v = ((dz - az) * (x - dx) + (ax - dx) * (z - dz)) / n;
          if (u < 0 || v < 0 || u + v > 1) continue;
          if (u * ay + v * by + (1 - u - v) * dy > o.y) hidden++;
        }
      }
      expect(hidden).toBeLessThanOrEqual(Math.ceil(inside.length * 0.12));
    }
  }
});

test('a fall is loud close by, soft from afar, and louder the higher it is', () => {
  const hear = (high: number, away: number) => levelsOf({ power: 0, venting: false, away: 2, speed: 0, gust: 0, falls: [{ high, away }] }).water;
  expect(hear(45, 20)).toBeGreaterThan(0.8);
  expect(hear(45, 500)).toBeLessThan(0.05);
  expect(hear(10, 50)).toBeLessThan(hear(50, 50));
  expect(levelsOf({ power: 0, venting: false, away: 2, speed: 0, gust: 0 }).water).toBe(0);
});
