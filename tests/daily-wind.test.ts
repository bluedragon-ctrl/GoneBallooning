import { expect, test } from 'vitest';
import { WEATHER } from '../src/data/windAndWeather';
import { CFG } from '../src/config';
import { dailyShare, dailyWindAt, flatSpeed } from '../src/sim/dailyWind';
import { landEffect, windEffects } from '../src/sim/effects';
import type { Land } from '../src/sim/land';
import { LakeBreeze } from '../src/sim/lakeBreeze';
import { Relief } from '../src/sim/relief';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';

const over = (h: (x: number, z: number) => number) => new Relief({ surface: h } as unknown as Land);
const at = (hour: number) => dailyWindAt(hour, { valley: 0, slope: 0, day: 0 });
const walls = (z: number) => Math.min(70, 70 * (z / 140) ** 2);
/** The wind that a free wind becomes at a place, at an hour. */
const blow = (r: Relief, hour: number, x: number, z: number, y: number, strength = 1) => r.addDaily({ x, y: 1.5, z }, 0, 0, y, at(hour), strength);

test('the hours: down at night, up by day, neither in between, slopes first', () => {
  for (const h of [23.5, 0, 3, 5.9]) expect(at(h).valley).toBe(1);
  for (const h of [13, 14.5, 16]) expect(at(h).valley).toBe(-1);
  for (const h of [9, 9.5, 10, 19, 19.5, 20]) expect(at(h).valley).toBeCloseTo(0);
  expect(at(20.5).slope).toBeGreaterThan(at(20.5).valley);
  for (let h = 0; h < 24; h += 0.05) for (const k of ['valley', 'slope', 'day'] as const) expect(Math.abs(at((h + 0.05) % 24)[k] - at(h)[k])).toBeLessThan(0.05);
});

test('a clear night flows down the valley whatever blows above, the day blows up it, and neither rises or sinks', () => {
  const r = over((x, z) => 200 - 0.05 * x + walls(z)); // falls towards +x
  for (const [x, z] of [[8, 0], [-8, 0], [0, 8], [-5, -5]]) {
    const night = blow(r, 2, x, z, 230), day = blow(r, 14, x, z, 230);
    expect(night.x).toBeGreaterThan(3);
    expect(day.x).toBeLessThan(-2.5);
    expect(-day.x).toBeLessThan(night.x);
    expect([night.y, day.y]).toEqual([1.5, 1.5]);
  }
  expect(blow(r, 2, -8, 0, 420)).toMatchObject({ x: -8, z: 0 }); // the way back, higher up
});

test('between night and day the usual wind of the valley comes back, so the clock never takes the wind away', () => {
  const r = over((x, z) => 200 - 0.05 * x + walls(z));
  for (const h of [9, 9.5, 10, 19.5]) expect(blow(r, h, 6, 2, 230)).toMatchObject({ x: 6, z: 2 });
  // it may only be weak for a moment, where it has to turn round; one game hour is 50 seconds
  for (const x of [6, -6]) {
    let weak = 0;
    for (let h = 0; h < 24; h += 0.02) if (Math.hypot(blow(r, h, x, 0, 230).x) < 1) weak += 0.02;
    expect(weak).toBeLessThan(1.5);
  }
  // half gone, the night wind has half the say
  const full = blow(r, 2, 6, 0, 230).x;
  expect(blow(r, 7.5, 6, 0, 230).x).toBeCloseTo((full + 6) / 2, 1);
});

test('a valley with no lower end has none, and at a pass it fades out', () => {
  expect(blow(over((_, z) => 200 + walls(z)), 2, -6, 0, 230).x).toBeCloseTo(-6);
  const pass = over((x, z) => 200 - 0.08 * Math.abs(x) + walls(z)), out = (x: number) => pass.addDaily({ x: 0, y: 0, z: 0 }, x, 0, 240 - 0.08 * Math.abs(x), at(2), 1).x;
  expect(out(400)).toBeGreaterThan(3);
  expect(out(-400)).toBeLessThan(-3);
  expect(Math.abs(out(0))).toBeLessThan(0.5);
});

test('on open slopes it is a light wind on top of the free one', () => {
  const r = over((x) => 500 - 0.3 * x);
  expect(blow(r, 2, 5, 0, 515).x).toBeCloseTo(7);
  expect(blow(r, 14, 5, 0, 515).x).toBeCloseTo(3);
  expect(blow(r, 2, 5, 0, 600).x).toBe(5);
});

test('clouds weaken it, rain nearly stops it, storms have none', () => {
  expect(dailyShare(WEATHER.clear.wind)).toBe(1);
  expect(dailyShare(WEATHER.cloudy.wind)).toBeCloseTo(0.5);
  expect(dailyShare(WEATHER.rain.wind)).toBeLessThan(0.1);
  expect(dailyShare(WEATHER.storm.wind)).toBe(0);
});

test('in a real world the night wind is found in valleys, carries downhill, is named, and changes smoothly', () => {
  const s = new Simulation(11), w = { x: 0, y: 0, z: 0 }, night = nextTimeAt(0, 23);
  let found = 0, lower = 0, named = 0, jump = 0;
  s.time = night;
  for (let i = 0; i < 8000 && found < 120; i++) {
    const x0 = (i % 90) * 211 - 9500, z0 = Math.floor(i / 90) * 211 - 9500, g = s.land.surface(x0, z0);
    if (s.relief.daily(x0, z0, g + 30, s.daily, 1) < 0.6) continue;
    found++;
    const effects = windEffects(s, x0, z0, g + 30);
    if (effects.includes('nightWind') || effects.includes('river')) named++;
    let x = x0, z = z0;
    for (let t = 0; t < 180; t += 2) {
      s.time = night + t;
      s.relief.addDaily(Object.assign(w, { x: 0, y: 0, z: 0 }), x, z, s.land.surface(x, z) + 30, s.daily, 1);
      const { x: vx, z: vz } = w;
      x += vx * 2;
      z += vz * 2;
      s.relief.addDaily(Object.assign(w, { x: 0, y: 0, z: 0 }), x0 + t, z0, g + 30, s.daily, 1);
      const old = { ...w };
      s.relief.addDaily(Object.assign(w, { x: 0, y: 0, z: 0 }), x0 + t + 2, z0, g + 30, s.daily, 1);
      jump = Math.max(jump, Math.hypot(w.x - old.x, w.z - old.z));
    }
    s.time = night;
    if (s.land.surface(x, z) < g + 1) lower++;
  }
  expect(found).toBe(120);
  expect(named).toBe(found);
  expect(lower / found).toBeGreaterThan(0.8);
  expect(jump).toBeLessThan(1);
});

test('over flat land the day is lively low down, the night slow low down and fast above, and landing stays gentle', () => {
  const [day, night] = [at(14), at(2)];
  for (const above of [0, 5, 10, 15]) for (const gust of [-1, 0, 1]) expect(flatSpeed(above, day, gust)).toBe(1);
  expect(flatSpeed(60, day, 0)).toBeCloseTo(1.2);
  expect(flatSpeed(60, day, 1)).toBeCloseTo(1.4);
  expect(flatSpeed(10, night, 0)).toBeCloseTo(0.8);
  expect(flatSpeed(150, night, 0)).toBeCloseTo(1.25);
  for (const now of [day, night]) expect(flatSpeed(300, now, 1)).toBe(1);
  for (const h of [9.5, 19.5]) for (const above of [10, 60, 150]) expect(flatSpeed(above, at(h), 1)).toBeCloseTo(1);
  for (const now of [day, night]) for (let y = 0; y < 300; y++) expect(Math.abs(flatSpeed(y + 1, now, 1) - flatSpeed(y, now, 1))).toBeLessThan(0.04);
});

test('in a real world the hour changes only the speed over flat land, softly, and a storm ends it', () => {
  const s = new Simulation(11), w = { x: 0, y: 0, z: 0 }, day = nextTimeAt(0, 14), named = new Set<string>();
  let places = 0, jump = 0, lively = 0;
  for (let i = 0; i < 900; i++) {
    const x = (i % 30) * 311 - 4500, z = Math.floor(i / 30) * 311 - 4500, y = s.land.surface(x, z) + 60;
    s.time = day;
    if (s.relief.daily(x, z, y, s.daily, 1) > 0 || s.breeze(x, z, y) > 0 || s.rivers.at(x, z, y) || s.relief.overTop(x, z, y) > 0 || s.relief.overGround(x, z, y) !== 1 && s.relief.overGround(x, z, y) < 0.9) continue;
    places++;
    const speed = s.hourSpeed(x, z, y);
    lively += speed;
    s.addDaily(Object.assign(w, { x: 5, y: 1, z: 0 }), x, z, y + 60);
    expect(w).toMatchObject({ y: 1 });
    // a balloon in a 10 m/s wind for one second
    s.time = day + 1;
    jump = Math.max(jump, Math.abs(s.hourSpeed(x + 10, z, y) - speed));
    windEffects(s, x, z, y).forEach((e) => named.add(e));
    s.time = nextTimeAt(day, 2);
    windEffects(s, x, z, y - 30).forEach((e) => named.add(e));
    windEffects(s, x, z, y + 90).forEach((e) => named.add(e));
    const { wind } = s.weather;
    s.weather.wind = WEATHER.storm.wind;
    expect(s.hourSpeed(x, z, y)).toBe(1);
    s.weather.wind = wind;
  }
  expect(places).toBeGreaterThan(50);
  expect(lively / places).toBeCloseTo(CFG.dailyWind.flat.day.fast, 1);
  expect(jump).toBeLessThan(0.1);
  for (const name of ['dayAir', 'slowNight', 'fastNight']) expect(named).toContain(name);
});

/** A breeze over a land where lake() says how much lake is at a place. */
const lakes = (lake: (x: number, z: number) => number) => new LakeBreeze({ at: (x: number, z: number) => ({ lake: lake(x, z) }) } as unknown as Land);
const breeze = (b: LakeBreeze, hour: number, x: number, above = 30, strength = 1, free = 0) => {
  const air = { x: 0, y: 1.5, z: free };
  b.add(air, x, 0, above, at(hour), strength);
  return air;
};

test('at a large lake the wind comes onto the land by day and goes back out at night, near the shore and low down', () => {
  const b = lakes((x) => (x < 0 ? 1 : 0));
  for (const x of [-150, 0, 150]) {
    expect(breeze(b, 14, x, 30, 1, 6)).toMatchObject({ y: 1.5 });
    expect(breeze(b, 14, x, 30, 1, 6).x).toBeCloseTo(3, 0);
    expect(breeze(b, 2, x, 30, 1, 6).x).toBeCloseTo(-2.5, 0);
    expect(Math.abs(breeze(b, 14, x, 30, 1, 6).z)).toBeLessThan(1);
  }
  for (const x of [-700, 700]) expect(breeze(b, 14, x)).toMatchObject({ x: 0 });
  expect(breeze(b, 14, 0, 110)).toMatchObject({ x: 0 });
  expect(breeze(b, 9.5, 0, 30, 1, 6)).toMatchObject({ x: 0, z: 6 }); // the usual wind between the two
  expect(breeze(b, 14, 0, 30, WEATHER.cloudy.wind).x).toBeCloseTo(1.5, 0);
  expect(breeze(b, 14, 0, 30, WEATHER.storm.wind)).toMatchObject({ x: 0 });
  for (let x = -800; x < 800; x += 10) expect(Math.abs(breeze(b, 14, x + 10).x - breeze(b, 14, x).x)).toBeLessThan(0.4);
});

test('small lakes, the middle of a lake and narrow arms have no breeze', () => {
  const pond = lakes((x, z) => (Math.hypot(x, z) < 400 ? 1 : 0)), arm = lakes((x) => (Math.abs(x) < 130 ? 1 : 0)), sea = lakes(() => 1);
  for (let x = 0; x <= 800; x += 100) expect(Math.abs(breeze(pond, 14, x).x)).toBeLessThan(0.1);
  expect(Math.abs(breeze(arm, 14, 0).x)).toBeLessThan(0.1);
  expect(breeze(sea, 14, 0).x).toBe(0);
});

test('in a real world the breeze is named at the shore, shows as long ribbons, and has the say there', () => {
  const s = new Simulation(11), w = { x: 0, y: 0, z: 0 };
  let found = 0, shown = 0, inland = 0, out = 0;
  const wet = (x: number, z: number) => [150, 300, 450].reduce((n, r) => n + (s.land.bare.at(x + (w.x / Math.hypot(w.x, w.z)) * r, z + (w.z / Math.hypot(w.x, w.z)) * r).lake > 0.5 ? 1 : 0), 0);
  for (let i = 0; i < 3600; i++) {
    const x = (i % 60) * 211 - 6300, z = Math.floor(i / 60) * 211 - 6300, y = s.land.surface(x, z) + 30;
    s.time = nextTimeAt(0, 14);
    if (s.breeze(x, z, y) < 0.95 || s.rivers.at(x, z, y)) continue;
    found++;
    const effects = windEffects(s, x, z, y);
    expect(effects).toContain('lakeBreeze');
    expect(effects).not.toContain('dayAir');
    if (landEffect(s, x, z, y) > 0.2) shown++;
    s.windAt(x, z, y, w);
    const ahead = wet(x, z);
    s.time = nextTimeAt(0, 2);
    s.windAt(x, z, y, w);
    if (wet(x, z) > ahead) inland++;
    else if (wet(x, z) < ahead) out++;
  }
  expect(found).toBeGreaterThan(50);
  expect(shown / found).toBeGreaterThan(0.98); // no ribbons where the air happens to stand still
  expect(inland / found).toBeGreaterThan(0.85);
  expect(out / found).toBeLessThan(0.05);
});
