import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER, type WeatherId } from '../src/data/windAndWeather';
import { FELT, windEffects } from '../src/sim/effects';
import { neutralHeat, newBalloon, stepFlight } from '../src/sim/flight';
import type { Peaks } from '../src/sim/peaks';
import { Simulation } from '../src/sim/simulation';
import { Waves } from '../src/sim/waves';
import type { Wind } from '../src/sim/wind';

const R = CFG.roughAir, HIGH = 440;
const world = (weather: WeatherId, seed = 'a1') => {
  const s = new Simulation(seed);
  s.weatherOverride = weather;
  Object.assign(s.weather, WEATHER[weather]);
  return s;
};
const places = Array.from({ length: 1500 }, (_, i) => [(i % 50) * 170 - 4000, Math.floor(i / 50) * 210 - 3000] as const);
const tops = (s: Simulation) => Array.from({ length: 400 }, (_, i) => s.peaks.in(i % 20, Math.floor(i / 20))).filter((p) => p !== null).filter((p) => p.h >= CFG.waves.least);

test('only storms have updrafts, with gentler sinking air between them', () => {
  for (const weather of ['clear', 'cloudy', 'rain', 'mist'] as const) {
    const s = world(weather);
    for (const [x, z] of places) expect(Math.abs(s.stormLift(x, z, HIGH))).toBe(0);
  }
  const s = world('storm'), lifts = places.map(([x, z]) => s.stormLift(x, z, HIGH)), most = Math.max(...lifts), least = Math.min(...lifts);
  expect(most).toBeGreaterThan(0.9 * R.drafts.up);
  expect(most).toBeLessThanOrEqual(R.drafts.up);
  expect(least).toBeLessThan(-0.9 * R.drafts.down);
  expect(least).toBeGreaterThanOrEqual(-R.drafts.down);
  expect(lifts.filter((v) => v > 1).length / lifts.length).toBeGreaterThan(0.12);
});

test('bumps stay away from the ground, storm drafts reach down to it but weaker, all of it ends below the safety net, and wind rivers are smooth', () => {
  const s = world('storm'), w = { x: 0, y: 0, z: 0 }, smoothWind = { x: 0, y: 0, z: 0 };
  expect(R.drafts.ends[1]).toBeLessThan(CFG.flight.ceiling);
  let inside = 0, felt = 0;
  for (const [x, z] of places) {
    const ground = s.relief.ground(x, z);
    expect(s.roughness(x, z, ground + R.low[0])).toBe(0);
    const low = s.land.surface(x, z), draft = s.roughAir.draft(x, z, low, s.time, s.weather.wind);
    expect(s.stormLift(x, z, low)).toBeCloseTo(CFG.groundCalm.left * draft, 9);
    if (Math.abs(draft) > 0.5) felt++;
    expect(s.roughness(x, z, R.drafts.ends[1])).toBe(0);
    for (const y of [95, 105, 115, 125, 135, 195, 205, 215, 225]) if (s.rivers.at(x, z, y) === 1) {
      inside++;
      s.windAt(x, z, y, w);
      s.windAt(x, z, y, smoothWind, false);
      expect(Math.hypot(w.x - smoothWind.x, w.y - smoothWind.y, w.z - smoothWind.z)).toBeLessThan(1e-9);
    }
  }
  expect(inside).toBeGreaterThan(5);
  expect(felt).toBeGreaterThan(200);
});

test('bumps even out and never jump', () => {
  const s = world('storm'), w = { x: 0, y: 0, z: 0 }, sum = { x: 0, y: 0, z: 0 }, old = { x: 0, y: 0, z: 0 }, N = 20000;
  let jump = 0, most = 0;
  for (let i = 0; i < N; i++) {
    s.roughAir.bump(i * 0.5, i * 0.2, HIGH, i * CFG.step, 1, w);
    if (i) jump = Math.max(jump, Math.hypot(w.x - old.x, w.y - old.y, w.z - old.z));
    for (const k of ['x', 'y', 'z'] as const) sum[k] += w[k] / N;
    most = Math.max(most, Math.abs(w.y));
    Object.assign(old, w);
  }
  expect(jump).toBeLessThan(0.25);
  expect(most).toBeGreaterThan(0.6 * R.bumps.up);
  for (const v of [sum.x, sum.y, sum.z]) expect(Math.abs(v)).toBeLessThan(0.35);
});

test('the air is rough behind high tops in strong wind and smooth before them', () => {
  const s = world('storm'), w = { x: 0, z: 0 }, behind: number[] = [], before: number[] = [];
  for (const p of tops(s)) {
    s.wind.at(p.x, p.z, p.h, s.time, s.weather.wind, w);
    const v = Math.hypot(w.x, w.z), at = (d: number) => [p.x + (w.x / v) * d, p.z + (w.z / v) * d, p.h, 500, s.time, s.weather.wind] as const;
    behind.push(s.roughAir.lee(...at(R.lee.at)));
    before.push(s.roughAir.lee(...at(-R.lee.at)));
  }
  const mean = (a: number[]) => a.reduce((m, v) => m + v / a.length, 0);
  expect(behind.length).toBeGreaterThan(5);
  expect(mean(behind)).toBeGreaterThan(0.5);
  expect(mean(before)).toBeLessThan(0.5 * mean(behind)); // a neighbour's rough air can reach there
});

/** Places around mountain tops, with the wind there as the land shapes it. */
const inMountains = (s: Simulation, see: (x: number, z: number, ground: number, wind: (y: number) => { x: number; y: number; z: number }) => void) => {
  for (const p of tops(s)) for (let k = 0; k < 144; k++) {
    const x = p.x + ((k % 12) - 6) * 80, z = p.z + (Math.floor(k / 12) - 6) * 80;
    see(x, z, s.relief.ground(x, z), (y) => {
      const w = { x: 0, y: 0, z: 0 };
      s.wind.at(x, z, y, s.time, s.weather.wind, w);
      return s.relief.shape(w, x, z, y, s.sun);
    });
  }
};

test('on a clear day the air behind high tops can be felt, and lower tops do it less', () => {
  const s = world('clear'), w = { x: 0, z: 0 }, much: number[] = [];
  for (const p of tops(s)) {
    s.wind.at(p.x, p.z, p.h, s.time, 1, w);
    const v = Math.hypot(w.x, w.z);
    much.push(s.roughAir.lee(p.x + (w.x / v) * R.lee.at, p.z + (w.z / v) * R.lee.at, p.h, 500, s.time, 1));
  }
  expect(much.sort((a, b) => a - b)[much.length >> 1]).toBeGreaterThan(0.25);
  const blow = { at: (_x: number, _z: number, _y: number, _t: number, speed: number, out: { x: number; z: number }) => Object.assign(out, { x: speed, z: 0 }) } as unknown as Wind;
  const behind = (h: number) => new Waves({ in: (i: number, j: number) => (i || j ? null : { x: 0, z: 0, h, white: 0, luck: 0 }) } as unknown as Peaks, blow).lee(R.lee.at, 0, h, 0, 20);
  expect(behind(200)).toBeCloseTo(1);
  expect(behind(120)).toBeGreaterThan(0.2);
  expect(behind(120)).toBeLessThan(0.7);
  expect(behind(R.lee.least - 1)).toBe(0);
});

test('narrow passes are rough in the wind, but not low down', () => {
  const s = world('storm');
  let narrow = 0, rough = 0;
  inMountains(s, (x, z, ground, wind) => {
    expect(s.roughAir.land(x, z, ground + R.near[0], wind(ground + R.near[0]), s.time, s.weather.wind)).toBe(0);
    const y = ground + R.near[1], w = wind(y);
    if (s.relief.pass(x, z, y) < 0.5 || Math.hypot(w.x, w.z) < R.pass.wind[1]) return;
    narrow++;
    if (s.roughAir.land(x, z, y, w, s.time, s.weather.wind) > 0.44) rough++;
  });
  expect(narrow).toBeGreaterThan(5);
  expect(rough).toBe(narrow);
});

test('sinking gusts come now and then, only where wind runs down a slope, and also low down', () => {
  const s = world('cloudy');
  let steep = 0, gusts = 0, most = 0, low = 0;
  inMountains(s, (x, z, ground, wind) => {
    const y = ground + 80, near = ground + 20, down = wind(near), w = wind(y), extra = s.roughAir.gust(x, z, y, w, w.y, s.time);
    low = Math.min(low, down.y + s.roughAir.gust(x, z, near, down, down.y, s.time));
    expect(extra).toBeLessThanOrEqual(0);
    if (extra < 0) expect(s.relief.spill(w, x, z, y)).toBeGreaterThan(R.gusts.spill[0]);
    if (extra < 0) expect(w.y + extra).toBeGreaterThanOrEqual(-R.gusts.most - 1e-9);
    if (s.relief.spill(w, x, z, y) < R.gusts.spill[1]) return;
    steep++;
    if (extra < -FELT) gusts++;
    most = Math.min(most, w.y + extra);
  });
  expect(gusts / steep).toBeGreaterThan(0.08);
  expect(gusts / steep).toBeLessThan(0.6);
  expect(most).toBeLessThan(-0.85 * R.gusts.most);
  expect(low).toBeLessThan(-0.85 * R.gusts.most);
});

test('the wind panel names updrafts, sinking air and rough air', () => {
  const s = world('storm'), seen = new Set(places.flatMap(([x, z]) => windEffects(s, x, z, HIGH)));
  for (const name of ['updraft', 'downdraft', 'rough'] as const) expect(seen).toContain(name);
});

test('a storm lifts a balloon above the thin air, and even its worst air never takes one far down', () => {
  const s = world('storm'), w = { x: 0, y: 0, z: 0 }, highest: number[] = [], lowest: number[] = [];
  for (let k = 0; k < 12; k++) {
    s.time = 431 * k;
    const b = newBalloon(k * 1300 - 8000, HIGH, k * 700);
    Object.assign(b, { heat: 0.815, hovering: false });
    let top = 0, low = Infinity;
    for (let i = 0; i < 60 * 240; i++, s.time += CFG.step) {
      stepFlight(b, { burn: true, vent: false, lever: 0 }, s.windAt(b.x, b.z, b.y, w), { height: () => 0 }, CFG.step);
      top = Math.max(top, b.y);
      low = Math.min(low, b.y);
    }
    highest.push(top);
    lowest.push(low);
  }
  highest.sort((a, b) => a - b);
  expect(highest[6]).toBeGreaterThan(CFG.flight.thinAir.high + 15);
  expect(highest[11]).toBeLessThan(CFG.flight.ceiling - 30);
  expect(Math.min(...lowest)).toBeGreaterThan(CFG.flight.thinAir.high - 60);
});

test('the same world has the same rough air', () => {
  const a = world('storm', 'b2'), b = world('storm', 'b2');
  a.time = b.time = 777;
  for (const [x, z] of places.slice(0, 200)) expect(a.windAt(x, z, 300, { x: 0, y: 0, z: 0 })).toEqual(b.windAt(x, z, 300, { x: 0, y: 0, z: 0 }));
});

test('a full blast holds a low balloon up in the worst air behind a slope and in a storm', () => {
  for (const sink of [R.gusts.most, R.drafts.down]) {
    const b = newBalloon(0, 40, 0);
    Object.assign(b, { hovering: false, heat: neutralHeat(40) });
    let low = 40;
    for (let i = 0; i < 30 / CFG.step; i++) {
      stepFlight(b, { burn: i * CFG.step > 1, vent: false, lever: 0 }, { x: 0, y: -sink, z: 0 }, { height: () => 0 }, CFG.step); // a second to notice
      low = Math.min(low, b.y);
    }
    expect(low).toBeGreaterThan(30);
    expect(b.y).toBeGreaterThan(100);
  }
});
