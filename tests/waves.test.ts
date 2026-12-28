import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/windAndWeather';
import { newBalloon, stepFlight } from '../src/sim/flight';
import type { Peak, Peaks } from '../src/sim/peaks';
import { Simulation } from '../src/sim/simulation';
import { Waves } from '../src/sim/waves';
import type { Wind } from '../src/sim/wind';

const W = CFG.waves, HIGH = 450;
/** Waves over these tops in a wind that blows east everywhere, as fast as the strength says. */
const over = (...tops: [x: number, z: number, h: number][]) => {
  const { cell } = CFG.peaks, peaks = tops.map(([x, z, h]): Peak => ({ x, z, h, white: 0, luck: 0 }));
  return new Waves(
    { in: (i: number, j: number) => peaks.find((p) => Math.floor(p.x / cell) === i && Math.floor(p.z / cell) === j) ?? null } as unknown as Peaks,
    { at: (_x: number, _z: number, _y: number, _t: number, speed: number, out: { x: number; z: number }) => Object.assign(out, { x: speed, z: 0 }) } as unknown as Wind,
  );
};

test('air rises over a high top in strong wind, sinks more gently behind it, and rests elsewhere', () => {
  const w = over([0, 0, 200]), at = (x: number, z: number, y = HIGH, speed = 20) => w.rise(x, z, y, 0, speed);
  expect(at(W.lift.at, 0)).toBeCloseTo(W.most);
  expect(at(0, 0)).toBeGreaterThan(0.9 * W.most);
  expect(at(W.sink.at, 0)).toBeCloseTo(-W.sink.most);
  expect(at(0, 0, HIGH, 12)).toBeGreaterThan(1);
  expect(at(0, 0, HIGH, 12)).toBeLessThan(0.6 * W.most);
  expect(at(0, 0, HIGH, W.wind[0])).toBe(0);
  for (const [x, z] of [[-1200, 0], [1200, 0], [0, 500], [0, -500]]) expect(Math.abs(at(x, z))).toBe(0);
  for (const y of [200, 200 + W.above[0], W.ends[1]]) expect(Math.abs(at(0, 0, y))).toBe(0);
  expect(over([0, 0, W.least - 1]).rise(0, 0, HIGH, 0, 20)).toBe(0);
});

test('a chain of tops does not add up, and nowhere does a wave begin or end with a jump', () => {
  const w = over([0, 0, 200], [500, 100, 190], [900, -300, 210]);
  let most = 0, jump = 0;
  for (let z = -900; z <= 900; z += 60) for (let x = -1500, old = 0; x < 2500; x += 5) {
    const v = w.rise(x, z, HIGH, 0, 20);
    jump = Math.max(jump, Math.abs(v - old));
    most = Math.max(most, v);
    old = v;
  }
  for (let y = 200, old = 0; y < 620; y++) {
    const v = w.rise(0, 0, y, 0, 20);
    jump = Math.max(jump, Math.abs(v - old));
    old = v;
  }
  expect(most).toBeLessThanOrEqual(W.most);
  expect(jump).toBeLessThan(0.1);
});

test('all rising air ends below the safety net, and no balloon reaches it', () => {
  expect(W.ends[1]).toBeLessThan(CFG.flight.ceiling);
  const b = newBalloon(0, 440, 0), w = over([0, 0, 220]);
  let top = 0;
  for (let i = 0; i < 60 * 300; i++) {
    stepFlight(b, { burn: true, vent: false, lever: 0 }, { x: 0, y: w.rise(W.lift.at, 0, b.y, 0, 30), z: 0 }, { height: () => 0 }, CFG.step);
    top = Math.max(top, b.y);
  }
  expect(top).toBeGreaterThan(CFG.flight.thinAir.high + 40);
  expect(top).toBeLessThan(CFG.flight.ceiling - 30);
});

test('drifting over real tops lifts a balloon above the thin air: a little on usual days, far in storms', () => {
  const s = new Simulation('a1'), tops: Peak[] = [], w = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) {
    const p = s.peaks.in(i, j);
    if (p && p.h >= W.least) tops.push(p);
  }
  expect(tops.length).toBeGreaterThan(10);
  const highest = (weather: 'clear' | 'storm') => {
    s.weatherOverride = weather;
    Object.assign(s.weather, WEATHER[weather]);
    return tops.slice(0, 12).map((p, k) => {
      s.time = 431 * k;
      s.wind.at(p.x, p.z, HIGH, s.time, s.weather.wind, w);
      const v = Math.hypot(w.x, w.z), b = newBalloon(p.x - (w.x / v) * 1000, HIGH, p.z - (w.z / v) * 1000);
      Object.assign(b, { heat: 0.815, hovering: false });
      let top = 0;
      for (let i = 0; i < 60 * 100; i++, s.time += CFG.step) {
        stepFlight(b, { burn: true, vent: false, lever: 0 }, s.windAt(b.x, b.z, b.y, w), { height: () => 0 }, CFG.step);
        top = Math.max(top, b.y);
      }
      return top;
    }).sort((a, b) => a - b)[6];
  };
  const usual = highest('clear'), storm = highest('storm');
  expect(usual).toBeGreaterThan(CFG.flight.thinAir.high);
  expect(usual).toBeLessThan(CFG.flight.thinAir.high + 30);
  expect(storm).toBeGreaterThan(usual + 12);
});

test('most tops that wear a cloud cap have a wave above them', () => {
  const s = new Simulation('a1'), w = { x: 0, y: 0, z: 0 };
  s.weatherOverride = 'cloudy';
  Object.assign(s.weather, WEATHER.cloudy);
  let caps = 0, waves = 0;
  for (let i = 0; i < 30; i++) for (let j = 0; j < 30; j++) {
    const p = s.peaks.in(i, j);
    if (p) for (let k = 0; k < 12; k++) {
      s.time = k * 700;
      s.windAt(p.x, p.z, p.h + CFG.peaks.wind, w);
      if (s.mountainAir.cap(p, s.time, Math.hypot(w.x, w.z), s.weather.cover, s.weather.dark) < 0.5) continue;
      caps++;
      if (s.waveLift(p.x, p.z, HIGH) > 0.25) waves++;
    }
  }
  expect(caps).toBeGreaterThan(10);
  expect(waves / caps).toBeGreaterThan(0.85);
});
