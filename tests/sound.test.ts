import { expect, test } from 'vitest';
import { levelLever, leverPower } from '../src/sim/flight';
import { gustAt, levelsOf, type Scene } from '../src/sound/levels';

const hear = (scene: Partial<Scene>) => levelsOf({ power: 0, venting: false, away: 2, speed: 0, gust: 0, ...scene });

test('the flame that keeps level is much quieter than a full blast, and a closed burner is silent', () => {
  const level = hear({ power: leverPower(levelLever(100)) }).burner;
  expect(hear({}).burner).toBe(0);
  expect(level).toBeGreaterThan(0.05);
  expect(level).toBeLessThan(0.35 * hear({ power: 1 }).burner);
});

test('the vent is heard only while it is open', () => {
  expect(hear({}).vent).toBe(0);
  expect(hear({ venting: true }).vent).toBeGreaterThan(0.5);
});

test('burner and vent are quieter from further away', () => {
  const at = (away: number) => hear({ power: 1, venting: true, away });
  for (const k of ['burner', 'vent'] as const) {
    expect(at(34)[k]).toBeLessThan(at(2)[k]);
    expect(at(300)[k]).toBeLessThan(0.15);
  }
});

test('faster wind and gusts sound louder and higher, still air is silent', () => {
  const all = [0, 3, 8, 15, 25].map((speed) => hear({ speed }));
  expect(all[0].wind).toBe(0);
  expect(hear({ gust: 1 }).wind).toBe(0);
  for (let i = 1; i < all.length; i++) {
    expect(all[i].wind).toBeGreaterThan(all[i - 1].wind);
    expect(all[i].windTone).toBeGreaterThan(all[i - 1].windTone);
  }
  expect(hear({ speed: 8, gust: 0.8 }).wind).toBeGreaterThan(1.5 * hear({ speed: 8 }).wind);
});

test('gusts come now and then, at uneven intervals, and never jump', () => {
  const peaks: number[] = [];
  let last = gustAt(0), blowing = false;
  for (let t = 0.05; t < 1200; t += 0.05) {
    const g = gustAt(t);
    expect(g).toBeGreaterThan(-0.25);
    expect(g).toBeLessThanOrEqual(1);
    expect(Math.abs(g - last)).toBeLessThan(0.1);
    if (g > 0.35 && !blowing) peaks.push(t);
    blowing = g > (blowing ? 0.25 : 0.35);
    last = g;
  }
  const gaps = peaks.slice(1).map((t, i) => t - peaks[i]);
  expect(peaks.length).toBeGreaterThan(40);
  expect(peaks.length).toBeLessThan(110);
  expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(2);
});

test('rain is heard, on the balloon most of all from the basket, and snow is silent', () => {
  const rain = (wet: number, snow = 0, away = 2) => hear({ rain: { wet, snow }, away });
  expect(hear({})).toMatchObject({ rain: 0, patter: 0 });
  expect(rain(1).rain).toBeGreaterThan(1.3 * rain(0.7).rain);
  expect(rain(1, 1)).toMatchObject({ rain: 0, patter: 0 });
  expect(rain(1, 0.5).patter).toBeLessThan(rain(1).patter);
  expect(rain(1, 0, 34).patter).toBeLessThan(0.2 * rain(1).patter);
  expect(rain(1, 0, 34).rain).toBe(rain(1).rain);
});
