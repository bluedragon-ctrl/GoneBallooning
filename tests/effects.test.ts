import { expect, test } from 'vitest';
import { WIND_EFFECTS, type WindEffect } from '../src/data/windAndWeather';
import { landEffect, windEffects } from '../src/sim/effects';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';

test('the named effects match the wind that blows, and each of them occurs', () => {
  const s = new Simulation(11), seen = new Set<WindEffect>(), w = { x: 0, y: 0, z: 0 }, free = { x: 0, z: 0 };
  s.time = nextTimeAt(0, 14);
  for (let i = 0; i < 30000; i++) {
    const x = (i % 150) * 60 - 4500, z = Math.floor(i / 150) * 45 - 4500, y = s.land.surface(x, z) + (i % 5 ? 15 + (i % 4) * 40 : 2);
    const effects = windEffects(s, x, z, y);
    effects.forEach((e) => seen.add(e));
    s.windAt(x, z, y, w);
    if (effects.includes('river')) expect(effects).toEqual(['river']);
    if (effects.includes('free')) {
      expect(effects).toEqual(['free']);
      if (s.rivers.at(x, z, y) > 0) continue; // the soft edge of a river
      s.wind.at(x, z, y, s.time, 1, free);
      expect(Math.abs(w.y)).toBeLessThanOrEqual(0.5);
      expect(Math.hypot(w.x - free.x, w.z - free.z)).toBeLessThan(5);
    }
  }
  expect([...seen].sort()).toEqual(Object.keys(WIND_EFFECTS).sort());
  s.time = nextTimeAt(s.time, 1);
  for (let i = 0; i < 2000; i++) expect(windEffects(s, i * 37, i * 11, s.land.surface(i * 37, i * 11) + 20)).not.toContain('sunLift');
});

test('ribbons show where the land shapes the wind, and never in the free wind or in a wind river', () => {
  const s = new Simulation(11), w = { x: 0, y: 0, z: 0 };
  s.time = nextTimeAt(0, 14);
  let shown = 0, climbs = 0;
  for (let i = 0; i < 12000; i++) {
    const x = (i % 120) * 75 - 4500, z = Math.floor(i / 120) * 90 - 4500, y = s.land.surface(x, z) + 10 + (i % 4) * 30, effects = windEffects(s, x, z, y), strength = landEffect(s, x, z, y);
    expect(strength).toBeGreaterThanOrEqual(0);
    expect(strength).toBeLessThanOrEqual(1);
    if (effects.includes('river')) expect(strength).toBe(0);
    if (effects.includes('free')) expect(strength).toBeLessThan(0.15);
    if (strength > 0.5) shown++;
    s.windAt(x, z, y, w);
    if (w.y > 1.4 && !s.rivers.at(x, z, y)) {
      climbs++;
      expect(strength).toBeGreaterThan(0.99);
    }
  }
  expect(shown).toBeGreaterThan(300);
  expect(climbs).toBeGreaterThan(100);
});
