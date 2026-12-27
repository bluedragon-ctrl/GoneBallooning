import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/windAndWeather';
import { TAU } from '../src/sim/math';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { blendWeather, weatherStateOf } from '../src/sim/weather';
import { windTurn } from '../src/sim/wind';

const SEEDS = Array.from({ length: 24 }, (_, i) => String(i));
const turnOf = (seed: string) => windTurn(new Stream(seed, 'wind compass'));
const apart = (a: number, b: number) => (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 360) / TAU;
const share = (list: number[], is: (v: number) => boolean) => list.filter(is).length / list.length;

test('every world has its own compass, always the same one', () => {
  const quarters = new Set(SEEDS.map((s) => Math.floor((((turnOf(s)(0) % TAU) + TAU) % TAU) / (TAU / 4))));
  expect(quarters.size).toBe(4);
  expect(turnOf('7')(1234)).toBe(turnOf('7')(1234));
});

test('waiting changes the winds: a little in 2 minutes, usually enough in 10', () => {
  const after = (minutes: number) => SEEDS.flatMap((s) => { const t = turnOf(s); return Array.from({ length: 200 }, (_, i) => apart(t(i * 97), t(i * 97 + minutes * 60))); });
  expect(share(after(2), (v) => v < 45)).toBeGreaterThan(0.75);
  expect(share(after(10), (v) => v > 45)).toBeGreaterThan(0.55);
  expect(share(after(10), (v) => v > 90)).toBeGreaterThan(0.25);
});

test('the winds turn calmly, and never jump', () => {
  let fastest = 0;
  for (const s of SEEDS) for (let t = 0, turn = turnOf(s); t < 24000; t += 5) fastest = Math.max(fastest, apart(turn(t), turn(t + 5)) / 5);
  expect(fastest).toBeLessThan(1);
});

test('a storm raises the wind slowly, while the sky darkens fast', () => {
  const now = weatherStateOf('rain');
  for (let t = 0; t < 15; t += CFG.step) blendWeather(now, 'storm', CFG.step);
  expect(now.fog).toBeLessThan(0.15);
  expect(now.wind).toBeLessThan(1.45);
  for (let t = 0; t < 135; t += CFG.step) blendWeather(now, 'storm', CFG.step);
  expect(now.wind).toBeGreaterThan(0.95 * WEATHER.storm.wind);
});

test('while time is skipped, the wind at the balloon follows the clock', () => {
  const s = new Simulation('11'), b = s.balloon, now = { x: 0, y: 0, z: 0 };
  s.teleport(b.x, b.z, 0.1);
  s.step({ burn: false, vent: true, lever: 0 });
  const before = { ...s.windHere };
  for (let i = 0; i < 100; i++) s.rest(s.time + 9);
  expect(s.windHere).toEqual(s.windAt(b.x, b.z, b.y, now));
  expect(s.windHere).not.toEqual(before);
});
