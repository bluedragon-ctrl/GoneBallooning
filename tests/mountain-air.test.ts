import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES } from '../src/data/biomes';
import { GroundMist } from '../src/render/groundMist';
import { peakGlow } from '../src/sim/daylight';
import { plumeOf } from '../src/sim/mountainAir';
import type { Peak } from '../src/sim/peaks';
import { Simulation } from '../src/sim/simulation';
import { DAY_SECONDS } from '../src/sim/time';

const peaksOf = (sim: Simulation, reach = 14) => {
  const out: Peak[] = [];
  for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) {
    const p = sim.peaks.in(i, j);
    if (p) out.push(p);
  }
  return out;
};

test('tops are the highest ground around, and the same whatever is asked first', () => {
  const a = new Simulation('air'), b = new Simulation('air'), peaks = peaksOf(a);
  expect(peaks.length).toBeGreaterThan(10);
  for (const p of peaks) {
    expect(b.peaks.in(Math.floor(p.x / CFG.peaks.cell), Math.floor(p.z / CFG.peaks.cell))).toEqual(p);
    for (let k = 0; k < 8; k++) expect(a.land.bare.at(p.x + 8 * Math.cos(k * 0.785), p.z + 8 * Math.sin(k * 0.785)).h).toBeLessThan(p.h + 1);
  }
});

test('snow blows only off white tops and in strong wind', () => {
  const top = { x: 0, z: 0, h: 180, white: 60, luck: 0.5 }, { wind } = CFG.mountainAir.plumes;
  expect(plumeOf(top, wind[0] - 1)).toBe(0);
  expect(plumeOf(top, wind[1])).toBe(1);
  expect(plumeOf({ ...top, white: -5 }, wind[1])).toBe(0);
});

test('peaks glow around sunrise and sunset, not by day, at night or under clouds', () => {
  for (const h of [5.9, 19.4]) expect(peakGlow(h, 0)).toBe(1);
  for (const h of [0, 4, 8, 12, 17, 21, 23.9]) expect(peakGlow(h, 0)).toBe(0);
  expect(peakGlow(5.9, 0.6)).toBe(0);
});

test('some nights have a sea of mist, and it stays the same from dusk to late morning', () => {
  const { mountainAir } = new Simulation('air'), hour = DAY_SECONDS / 24, noon = (12 - CFG.time.startHour) * hour;
  let seas = 0;
  for (let n = 0; n < 200; n++) {
    const at = (h: number) => mountainAir.sea(noon + n * DAY_SECONDS + h * hour);
    seas += at(9);
    expect(at(21)).toBe(at(9));
  }
  expect(seas / 200).toBeGreaterThan(CFG.mountainAir.sea.odds - 0.12);
  expect(seas / 200).toBeLessThan(CFG.mountainAir.sea.odds + 0.12);
});

test('cloud caps are rare, need wind and cloud, and stand on the highest tops', () => {
  const sim = new Simulation('air'), high = peaksOf(sim).filter((p) => p.h >= CFG.mountainAir.caps.least), worn = (wind: number, cover: number, dark = 0) => {
    let n = 0;
    for (const p of high) for (let d = 0; d < 20; d++) n += sim.mountainAir.cap(p, d * DAY_SECONDS, wind, cover, dark) > 0.5 ? 1 : 0;
    return n / (high.length * 20);
  };
  expect(high.length).toBeGreaterThan(5);
  expect(worn(12, 0.65)).toBeGreaterThan(0.1);
  expect(worn(12, 0.65)).toBeLessThan(0.35);
  expect(worn(3, 0.65)).toBe(0);
  expect(worn(12, 0.1)).toBe(0);
  expect(worn(12, 1, 0.82)).toBe(0);
  expect(sim.mountainAir.cap({ ...high[0], h: 100 }, 0, 12, 1, 0)).toBe(0);
});

test('a sea of mist fills mountain valleys, leaves the tops clear, and changes nothing elsewhere', () => {
  const sim = new Simulation('air'), { land } = sim, M = BIOMES.findIndex((b) => b.name === 'Mountains'), p = peaksOf(sim).sort((a, b) => b.h - a.h)[0];
  const mist = new GroundMist(land), sea = new GroundMist(land), a = { x: 0, y: 0 }, b = { x: 0, y: 0 };
  sea.sea = 1;
  mist.fill(p.x, p.z);
  sea.fill(p.x, p.z);
  sea.at(p.x, p.z, b);
  expect(b.x).toBeLessThan(p.h - 3 * CFG.mist.depth);
  let below = 0, other = 0;
  for (let i = 0; i < 900; i++) {
    const r = 70 * Math.sqrt(i), x = p.x + r * Math.cos(i * 2.4), z = p.z + r * Math.sin(i * 2.4), share = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => land.at(x + 280 * Math.cos(k * 0.785), z + 280 * Math.sin(k * 0.785)).biome[M]);
    mist.at(x, z, a);
    sea.at(x, z, b);
    if (Math.min(...share) > 0.99 && land.at(x, z).biome[M] > 0.99 && land.at(x, z).h < b.x - 10) {
      below++;
      expect(b.y).toBeGreaterThan(2.5);
    }
    if (Math.max(...share, land.at(x, z).biome[M]) === 0) {
      other++;
      expect(Math.abs(b.x - a.x)).toBeLessThan(0.1);
      expect(Math.abs(b.y - a.y)).toBeLessThan(0.02);
    }
  }
  expect(below).toBeGreaterThan(15);
  expect(other).toBeGreaterThan(15);
});
