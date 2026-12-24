import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/weather';
import { neutralHeat, newBalloon, stepFlight } from '../src/sim/flight';
import { normalizeSeed, Stream } from '../src/sim/random';
import { parseSave, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import { dayAt, DAY_SECONDS, hourAt, nextTimeAt } from '../src/sim/time';
import { WeatherPlan } from '../src/sim/weather';

const idle = { burn: false, vent: false };
const run = (sim: Simulation, seconds: number, input = idle) => {
  for (let i = 0; i < seconds / CFG.step; i++) sim.step(input);
};
const fingerprint = (sim: Simulation) => {
  const out: unknown[] = [];
  for (let i = 0; i < 60; i++) {
    const x = Math.cos(i) * i * 150, z = Math.sin(i) * i * 150, w = { x: 0, z: 0 };
    out.push(sim.land.ground(x, z), sim.land.nameAt(x, z), { ...sim.wind.at(x, z, i * 4, i * 30, 1, w) });
  }
  out.push(sim.plants.list(3, -7, 'big'), sim.plants.list(3, -7, 'small'));
  return out;
};

describe('seeds', () => {
  test('the same seed gives the same world, start, weather and flight', () => {
    const a = new Simulation('Blue Dragon'), b = new Simulation('  blue   dragon ');
    expect(fingerprint(a)).toEqual(fingerprint(b));
    for (const s of [a, b]) {
      run(s, 8, { burn: true, vent: false });
      run(s, 300);
    }
    expect(b.balloon).toEqual(a.balloon);
    expect(b.weatherId).toBe(a.weatherId);
    expect([...b.wildlife.herds]).toEqual([...a.wildlife.herds]);
  });

  test('version 1 of the generator keeps making the same world', () => {
    // If this fails on purpose, raise GENERATOR_VERSION and update the numbers.
    const s = new Simulation(11), spots = [[0, 0], [1234, -987], [-20500, 8800]].map(([x, z]) => [s.land.nameAt(x, z), +s.land.ground(x, z).toFixed(3)]);
    expect({ spots, start: [s.balloon.x, s.balloon.z].map(Math.round), plants: s.plants.list(0, 0, 'big').length }).toMatchInlineSnapshot(`
      {
        "plants": 16,
        "spots": [
          [
            "Mountains",
            117.524,
          ],
          [
            "Pine forest",
            7.675,
          ],
          [
            "Dry steppe",
            11.789,
          ],
        ],
        "start": [
          -977,
          1646,
        ],
      }
    `);
  });

  test('numbers and text both work, and different seeds differ', () => {
    expect(new Simulation(11).seed).toBe(new Simulation('11').seed);
    expect(fingerprint(new Simulation(11))).not.toEqual(fingerprint(new Simulation(12)));
    expect(normalizeSeed(' A  b ')).toBe('a b');
  });

  test('streams are independent, also between neighbouring seeds', () => {
    const list = (seed: string, name: string) => Array.from({ length: 200 }, (_, i) => new Stream(seed, name).cell(i, -i, 1));
    const all = [list('11', 'land'), list('11', 'wind'), list('12', 'land'), list('12', 'wind')];
    for (const v of all) expect(Math.abs(v.reduce((a, b) => a + b) / 200 - 0.5)).toBeLessThan(0.08);
    const corr = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - 0.5) * (b[i] - 0.5), 0) / 200 / (1 / 12);
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) expect(Math.abs(corr(all[i], all[j]))).toBeLessThan(0.25);
  });

  test('every seed starts on dry land', () => {
    for (let i = 0; i < 25; i++) {
      const s = new Simulation('start ' + i);
      expect(s.land.ground(s.balloon.x, s.balloon.z)).toBeGreaterThanOrEqual(3);
      expect(s.land.at(s.balloon.x, s.balloon.z).mount).toBeLessThan(0.05);
    }
  });
});

describe('wind', () => {
  test('nearly every direction is reachable by choosing a height', () => {
    const s = new Simulation('reach'), w = { x: 0, z: 0 }, gaps: number[] = [];
    for (let p = 0; p < 200; p++) {
      const a: number[] = [];
      for (let y = 5; y <= 270; y += 5) {
        s.wind.at(p * 700, p * 300, y, 0, 1, w);
        a.push(Math.atan2(w.z, w.x));
      }
      a.sort((q, r) => q - r);
      gaps.push(Math.max(a[0] + Math.PI * 2 - a[a.length - 1], ...a.slice(1).map((v, i) => v - a[i])));
    }
    gaps.sort((q, r) => q - r);
    expect(gaps[100]).toBeLessThan(0.8); // about 45 degrees
    expect(gaps[180]).toBeLessThan(1.3);
  });
});

describe('flight', () => {
  const calm = { x: 0, z: 0 }, flat = () => 0;
  test('burning climbs, venting sinks, and nothing pushes sideways without wind', () => {
    const b = newBalloon(0, 100, 0);
    for (let i = 0; i < 600; i++) stepFlight(b, { burn: true, vent: false }, calm, flat, CFG.step);
    expect(b.y).toBeGreaterThan(130);
    for (let i = 0; i < 1500; i++) stepFlight(b, { burn: false, vent: true }, calm, flat, CFG.step);
    expect(b.y).toBeLessThan(100);
    expect([b.x, b.z]).toEqual([0, 0]);
  });
  test('barely sinks from neutral heat, stays below the ceiling, and rests on the ground', () => {
    const b = newBalloon(0, 100, 0);
    b.heat = neutralHeat(100);
    for (let i = 0; i < 600; i++) stepFlight(b, idle, calm, flat, CFG.step);
    expect(Math.abs(b.y - 100)).toBeLessThan(3);
    for (let i = 0; i < 6000; i++) stepFlight(b, { burn: true, vent: false }, calm, flat, CFG.step);
    expect(b.y).toBe(CFG.flight.ceiling);
    for (let i = 0; i < 12000; i++) stepFlight(b, { burn: false, vent: true }, { x: 8, z: 0 }, flat, CFG.step);
    expect(b.landed).toBe(true);
    expect(Math.abs(b.vx)).toBeLessThan(0.01);
  });
});

describe('time and weather', () => {
  test('hour and day follow from time', () => {
    expect(hourAt(0)).toBe(CFG.time.startHour);
    expect(dayAt(0)).toBe(0);
    expect(dayAt(DAY_SECONDS)).toBe(1);
    expect(hourAt(nextTimeAt(5000, 3))).toBeCloseTo(3, 6);
    expect(nextTimeAt(5000, 3)).toBeGreaterThan(5000);
  });
  test('weather is the same whether time runs, jumps or goes back', () => {
    const a = new WeatherPlan(new Stream('w', 'weather')), b = new WeatherPlan(new Stream('w', 'weather'));
    const seen = new Set<string>();
    let last = a.at(0);
    for (let t = 0; t < 60000; t += 20) {
      const id = a.at(t);
      if (id !== last) expect(WEATHER[last].next).toContain(id);
      seen.add((last = id));
    }
    expect(seen.size).toBe(5);
    const late = b.at(50000);
    expect(b.at(100)).toBe('clear');
    expect(b.at(50000)).toBe(late);
    expect(a.at(50000)).toBe(late);
  });
});

describe('saves', () => {
  test('continue in mid-air exactly where they stopped', () => {
    const a = new Simulation('save me');
    run(a, 9, { burn: true, vent: false });
    run(a, 200);
    const save = parseSave(JSON.stringify(toSave(a)))!;
    const b = new Simulation('ignored', save);
    expect(b.balloon.y).toBe(a.balloon.y);
    run(a, 60);
    run(b, 60);
    expect(b.balloon).toEqual(a.balloon);
    expect(b.weather).toEqual(a.weather);
    expect(b.hour).toBe(a.hour);
  });
  test('broken saves are refused', () => {
    const good = toSave(new Simulation('x'));
    for (const bad of ['', '{}', 'null', '[]', JSON.stringify({ ...good, format: 99 }), JSON.stringify({ ...good, balloon: { x: 1 } }), JSON.stringify({ ...good, weather: {} })])
      expect(parseSave(bad)).toBeNull();
  });
});
