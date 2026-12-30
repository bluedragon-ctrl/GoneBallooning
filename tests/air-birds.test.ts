import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { discoveryName, subjectName } from '../src/data/photos';
import { FLOCKS, SOARERS } from '../src/data/smallLife';
import { formation } from '../src/sim/formation';
import { mulberry } from '../src/sim/random';
import type { AirBird, AirGroup } from '../src/sim/airBirds';
import { HALF } from '../src/render/glass';
import { recognise } from '../src/sim/recognise';
import { Simulation } from '../src/sim/simulation';

/** The balloon rests at noon in clear weather, and the birds live on for so many seconds. */
function noon(seed: string, seconds: number, each?: (s: Simulation) => void): Simulation {
  const s = new Simulation(seed);
  s.weatherOverride = 'clear';
  while (Math.abs(s.hour - 13) > 0.1) s.time += 2;
  s.teleport(s.balloon.x, s.balloon.z, 60);
  for (let i = 0; i < seconds * 60; i++) {
    s.time += CFG.step;
    s.airBirds.step(CFG.step);
    each?.(s);
  }
  return s;
}
const flocks = (s: Simulation) => s.airBirds.groups.filter((g) => !g.circles && (g.birds[0].id === 'goose' || g.birds[0].id === 'crane')), circling = (s: Simulation) => s.airBirds.groups.filter((g) => g.circles);
const photo = (s: Simulation, a: AirBird, zoom: number) => {
  const eye = { x: a.x + 60, y: a.y - 6, z: a.z + 20 }, x = a.x - eye.x, y = a.y - eye.y, z = a.z - eye.z, d = Math.hypot(x, y, z);
  return recognise(s, { eye, yaw: Math.atan2(-x, -z), pitch: -Math.asin(y / d), zoom, half: HALF / zoom, fog: { near: 1500, far: 2500 }, stars: 0, moon: 0, lights: 0 });
};

test('flocks of geese and of cranes fly with the wind of their height, without jumps', () => {
  const kinds = new Set<string>(), w = { x: 0, y: 0, z: 0 };
  for (const seed of ['alpha', 'heron', '3']) {
    let jump = 0;
    const s = noon(seed, 60, ({ airBirds }) => { for (const g of airBirds.groups) for (const a of g.birds) jump = Math.max(jump, Math.hypot(a.x - a.px, a.y - a.py, a.z - a.pz)); });
    expect(flocks(s)).toHaveLength(FLOCKS.flocks);
    for (const { birds: [a, ...others] } of flocks(s)) {
      kinds.add(a.id);
      expect(others.every((o) => o.id === a.id)).toBe(true);
      expect(a.y).toBeGreaterThan(s.land.surface(a.x, a.z) + 5);
      s.windAt(a.x, a.z, a.y, w);
      const speed = Math.hypot(w.x, w.z);
      if (speed > 1.5) expect((w.x * (a.x - a.px) + w.z * (a.z - a.pz)) / speed / Math.hypot(a.x - a.px, a.z - a.pz)).toBeGreaterThan(0.8);
    }
    expect(jump).toBeLessThan(1);
  }
  expect([...kinds].sort()).toEqual(['crane', 'goose']);
});

test('flocks differ in shape, and no two birds take one place', () => {
  const r = mulberry(7);
  let lines = 0, even = 0;
  for (let i = 0; i < 200; i++) {
    const places = formation(11, r), one = places.filter(([, side]) => side > 0).length;
    expect(places).toHaveLength(11);
    for (const [j, [back, side]] of places.entries()) for (const [b, s] of places.slice(j + 1)) expect(Math.hypot(back - b, side - s)).toBeGreaterThan(0.5);
    if (one === 0 || one === 10) lines++;
    if (one === 5) even++;
  }
  expect(lines).toBeGreaterThan(20);
  expect(even).toBeLessThan(60);
});

test('buzzards or eagles circle where the sun makes the air rise, and none are there at night', () => {
  const met: AirGroup[] = [];
  for (const seed of ['alpha', 'heron', '3', 'bravo', 'cedar', 'delta']) {
    const s = noon(seed, 40);
    for (const g of circling(s)) {
      const [{ id, x, z }] = g.birds;
      met.push(g);
      expect(['buzzard', 'goldenEagle']).toContain(id);
      expect(g.birds.length).toBeLessThanOrEqual(SOARERS.birds[id as 'buzzard' | 'goldenEagle'].length);
      // the air rises in the middle of the circle, not always all the way around
      const lift = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => s.sunLift(x + 40 * Math.cos(i * 0.785), z + 40 * Math.sin(i * 0.785), s.land.surface(x, z) + 30));
      expect(Math.max(...lift)).toBeGreaterThan(0);
    }
  }
  expect(met.length).toBeGreaterThan(3);
  const s = new Simulation('alpha');
  while (Math.abs(s.hour - 0.5) > 0.1) s.time += 2;
  for (let i = 0; i < 1200; i++) s.airBirds.step(CFG.step);
  expect(circling(s)).toHaveLength(0);
  for (const g of flocks(s)) for (const a of g.birds) expect(a.size).toBeLessThan(0.05);
});

test('photos recognise them, larger ones with more stars', () => {
  const seen = new Set<string>();
  for (const seed of ['alpha', 'heron', '3', 'bravo', 'cedar', 'delta']) {
    const s = noon(seed, 40);
    for (const { birds: [a] } of s.airBirds.groups) {
      if (a.size < 0.8) continue;
      const near = photo(s, a, 6).find((o) => o.id === a.id), far = photo(s, a, 2).find((o) => o.id === a.id);
      if (!near) continue; // something stands before it
      seen.add(a.id);
      expect(near.kind).toBe('animal');
      expect(near.stars!).toBeGreaterThanOrEqual(far?.stars ?? 0);
    }
  }
  expect([...seen]).toEqual(expect.arrayContaining(['crane', 'goose', 'buzzard']));
  expect(subjectName({ kind: 'animal', id: 'buzzard' })).toBe('Common buzzard');
  expect(discoveryName({ kind: 'animal', id: 'goldenEagle' })).toBe('Golden eagles');
  expect(discoveryName({ kind: 'animal', id: 'crane' })).toBe('Cranes');
});
