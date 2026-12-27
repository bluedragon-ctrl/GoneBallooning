import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES, MOUNTAINS } from '../src/data/biomes';
import { windEffects } from '../src/sim/effects';
import { groundAirAt } from '../src/sim/groundAir';
import type { Land } from '../src/sim/land';
import { Relief } from '../src/sim/relief';
import { Simulation } from '../src/sim/simulation';
import { snowLineIn } from '../src/sim/snow';
import { sunAt } from '../src/sim/sun';

const own = (name: string) => BIOMES.find((b) => b.name === name)!.air;
const hill = (warms: number, slope: number) => new Relief({ surface: (_: number, z: number) => 500 - slope * z } as unknown as Land, () => ({ warms, wind: 1 }));
const lift = (warms: number, slope = 0.08) => hill(warms, slope).sunLift(0, 0, 530, sunAt(13, 0, { x: 0, z: 0, power: 0 }));

test('dry land warms the air most, snow and water hardly at all', () => {
  const [steppe, meadow, forest, snow] = ['Dry steppe', 'Meadow', 'Pine forest', 'Snowfield'].map((n) => lift(own(n).warms));
  expect(steppe).toBeGreaterThan(1.3 * meadow);
  expect(meadow).toBeGreaterThan(1.3 * forest);
  expect(snow).toBeLessThan(0.3 * meadow);
  expect(lift(CFG.ground.warms.water)).toBeLessThan(0.1 * meadow);
  expect(lift(9, 0.5)).toBeLessThanOrEqual(CFG.sunLift.most);
});

test('in real land forests are slower than the heath, high up nothing changes, and water, snow and biomes count', () => {
  const s = new Simulation('11'), seen = { forest: 0, heath: 0, water: 0, snow: 0 };
  for (let i = 0; i < 20000; i++) {
    const x = ((i * 7919) % 60000) - 30000, z = ((i * 104729) % 60000) - 30000, name = s.land.nameAt(x, z), { h, water, warm, biome, site } = s.land.at(x, z);
    const pure = Math.max(...biome) > 0.97 && Math.max(...site) < 0.01, white = biome[MOUNTAINS] > 0.97 && h > snowLineIn(warm) + 10, air = groundAirAt(s.land, x, z);
    if (h < water) {
      seen.water++;
      expect(air).toEqual({ warms: CFG.ground.warms.water, wind: 1 });
    } else if (white) {
      seen.snow++;
      expect(air.warms).toBeLessThanOrEqual(CFG.ground.warms.snow + 1e-6);
    } else if (pure && name === 'Pine forest') {
      seen.forest++;
      expect(air.wind).toBeLessThan(0.65);
    } else if (pure && name === 'Heath') {
      seen.heath++;
      expect(air.wind).toBeGreaterThan(1.2);
    }
    expect(s.relief.overGround(x, z, s.relief.ground(x, z) + CFG.ground.low[1])).toBe(1);
  }
  for (const n of Object.values(seen)) expect(n).toBeGreaterThan(20);
});

test('mountain tops are windier than the free wind, and only close above them', () => {
  const s = new Simulation('11'), w = { x: 0, y: 0, z: 0 }, free = { x: 0, z: 0 }, faster: number[] = [];
  for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) {
    const p = s.peaks.in(i, j);
    if (!p) continue;
    const y = p.h + 20;
    s.landWind(p.x, p.z, y, w, 1);
    s.wind.at(p.x, p.z, y, s.time, 1, free);
    faster.push(Math.hypot(w.x, w.z) / Math.hypot(free.x, free.z));
    if (s.relief.overTop(p.x, p.z, y) > 0.5 && !s.rivers.at(p.x, p.z, y)) expect(windEffects(s, p.x, p.z, y)).toContain('top');
    expect(s.relief.overTop(p.x, p.z, p.h + 160)).toBe(0);
  }
  expect(faster.length).toBeGreaterThan(20);
  faster.sort((a, b) => a - b);
  expect(faster[faster.length >> 1]).toBeGreaterThan(1.2);
  expect(faster.at(-1)).toBeLessThan(1.7);
});
