import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/windAndWeather';
import { burnerStrength, leverPower, levelLever, neutralHeat, newBalloon, stepFlight } from '../src/sim/flight';
import { normalizeSeed, Stream } from '../src/sim/random';
import { parseSave, SAVE_FORMAT, toSave } from '../src/sim/save';
import { Simulation } from '../src/sim/simulation';
import { dayAt, DAY_SECONDS, hourAt, nextTimeAt } from '../src/sim/time';
import { WeatherPlan } from '../src/sim/weather';

const idle = { burn: false, vent: false, lever: 0 };
const run = (sim: Simulation, seconds: number, input = idle) => {
  for (let i = 0; i < seconds / CFG.step; i++) sim.step(input);
};
const fingerprint = (sim: Simulation) => {
  const out: unknown[] = [];
  for (let i = 0; i < 60; i++) {
    const x = Math.cos(i) * i * 150, z = Math.sin(i) * i * 150, w = { x: 0, y: 0, z: 0 };
    out.push(sim.land.ground(x, z), sim.land.nameAt(x, z), { ...sim.windAt(x, z, i * 4, w) });
  }
  out.push(sim.plants.list(3, -7, 'big'), sim.plants.list(3, -7, 'small'));
  return out;
};

describe('seeds', () => {
  test('the same seed gives the same world, start, weather and flight', () => {
    const a = new Simulation('Blue Dragon'), b = new Simulation('  blue   dragon ');
    expect(fingerprint(a)).toEqual(fingerprint(b));
    for (const s of [a, b]) {
      run(s, 8, { burn: true, vent: false, lever: 0 });
      run(s, 300);
    }
    expect(b.balloon).toEqual(a.balloon);
    expect(b.weatherId).toBe(a.weatherId);
    expect([...b.wildlife.herds]).toEqual([...a.wildlife.herds]);
  });

  test('version 20 of the generator keeps making the same world', () => {
    // If this fails on purpose, raise GENERATOR_VERSION and update the numbers.
    const s = new Simulation(11), spots = [[0, 0], [1234, -987], [-20500, 8800]].map(([x, z]) => [s.land.nameAt(x, z), +s.land.ground(x, z).toFixed(3)]);
    expect({ spots, start: [s.balloon.x, s.balloon.z].map(Math.round), plants: s.plants.list(0, 0, 'big').length }).toMatchInlineSnapshot(`
      {
        "plants": 553,
        "spots": [
          [
            "Pine forest",
            19.57,
          ],
          [
            "Pine forest",
            9.867,
          ],
          [
            "Pine forest",
            36.143,
          ],
        ],
        "start": [
          478,
          2085,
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
    // several worlds and times: how far valleys turn the wind depends on where it comes from
    const w = { x: 0, y: 0, z: 0 }, gaps: number[] = [], high: number[] = [];
    for (const seed of ['reach', 'a', 'b', 'c']) for (const time of [0, 1500]) {
      const s = new Simulation(seed);
      s.time = time;
      for (let p = 0; p < 200; p++) {
        const a: number[] = [];
        for (let y = s.land.surface(p * 700, p * 300) + 5; y <= 400; y += 5) {
          s.windAt(p * 700, p * 300, y, w);
          a.push(Math.atan2(w.z, w.x));
        }
        a.sort((q, r) => q - r);
        (s.land.at(p * 700, p * 300).lift > 40 ? high : gaps).push(Math.max(a[0] + Math.PI * 2 - a[a.length - 1], ...a.slice(1).map((v, i) => v - a[i])));
      }
    }
    gaps.sort((q, r) => q - r);
    expect(gaps[Math.floor(gaps.length / 2)]).toBeLessThan(0.8); // about 45 degrees
    expect(gaps[Math.floor(0.9 * gaps.length)]).toBeLessThan(1.5); // the breeze at lakes takes some of the low directions by day; not all have to be in reach at any time
    // the highland takes the place of the lowest winds, so there is less to choose from, but still more than among mountains
    high.sort((q, r) => q - r);
    expect(high.length).toBeGreaterThan(50);
    expect(high[Math.floor(high.length / 2)]).toBeLessThan(1.4);
  });
});

describe('flight', () => {
  const calm = { x: 0, y: 0, z: 0 }, flat = { height: () => 0 };
  test('burning climbs, venting sinks, and nothing pushes sideways without wind', () => {
    const b = newBalloon(0, 100, 0);
    for (let i = 0; i < 600; i++) stepFlight(b, { burn: true, vent: false, lever: 0 }, calm, flat, CFG.step);
    expect(b.y).toBeGreaterThan(130);
    for (let i = 0; i < 1500; i++) stepFlight(b, { burn: false, vent: true, lever: 0 }, calm, flat, CFG.step);
    expect(b.y).toBeLessThan(100);
    expect([b.x, b.z]).toEqual([0, 0]);
  });
  test('barely sinks from neutral heat, climbs only as high as the thin air lets it, and rests on the ground', () => {
    const b = newBalloon(0, 100, 0);
    b.heat = neutralHeat(100);
    b.lever = levelLever(100);
    for (let i = 0; i < 600; i++) stepFlight(b, idle, calm, flat, CFG.step);
    expect(Math.abs(b.y - 100)).toBeLessThan(3);
    for (let i = 0; i < 12000; i++) stepFlight(b, { burn: true, vent: false, lever: 0 }, calm, flat, CFG.step);
    expect(Math.abs(b.y - CFG.flight.thinAir.high)).toBeLessThan(5);
    expect(Math.abs(b.vy)).toBeLessThan(0.05);
    for (let i = 0; i < 15000; i++) stepFlight(b, { burn: false, vent: true, lever: 0 }, { x: 8, y: 0, z: 0 }, flat, CFG.step);
    expect(b.landed).toBe(true);
    expect(Math.abs(b.vx)).toBeLessThan(0.01);
  });
  test('thin air slows the climb bit by bit, and never throws the balloon against the safety net', () => {
    const b = newBalloon(0, 0, 0), climb: Record<number, number> = {};
    let top = 0;
    for (let i = 0; i < 60 * 240; i++) {
      stepFlight(b, { burn: true, vent: false, lever: 0 }, calm, flat, CFG.step);
      climb[Math.floor(b.y / 10) * 10] ??= b.vy;
      top = Math.max(top, b.y);
    }
    expect(burnerStrength(CFG.flight.thinAir.from)).toBe(1);
    expect(climb[290]).toBeGreaterThan(5);
    expect(climb[400]).toBeGreaterThan(1.5);
    expect(climb[400]).toBeLessThan(climb[290] - 1);
    expect(top).toBeLessThan(CFG.flight.thinAir.high + 20);
  });
  test('the marked lever position holds the height, near the middle of the lever', () => {
    for (const y of [0, 20, 100, 200, 290, 400]) {
      const lever = levelLever(y), b = newBalloon(0, y, 0);
      if (y <= 200) expect(Math.abs(lever - 0.5)).toBeLessThan(0.2);
      expect(leverPower(lever)).toBeCloseTo(((neutralHeat(y) - CFG.flight.minHeat) * CFG.flight.cool) / CFG.flight.heatUp / burnerStrength(y), 9);
      Object.assign(b, { lever, heat: neutralHeat(y), hovering: false });
      for (let i = 0; i < 7200; i++) stepFlight(b, idle, calm, { height: () => -50 }, CFG.step);
      expect(b.y).toBeCloseTo(y, 3);
    }
  });
  test('the lever reaches from no fire to full burner, and never gives less when raised', () => {
    expect(leverPower(0)).toBeCloseTo(0, 9);
    expect(leverPower(1)).toBeCloseTo(1, 9);
    for (let l = 0; l < 1; l += 0.01) expect(leverPower(l + 0.01)).toBeGreaterThan(leverPower(l));
  });
  test('the lever moves gradually, stays where it is set, and a blast or the vent leaves it alone', () => {
    const b = newBalloon(0, 100, 0), go = (seconds: number, input: Partial<typeof idle>) => {
      for (let i = 0; i < seconds * 60; i++) stepFlight(b, { ...idle, ...input }, calm, flat, CFG.step);
    };
    go(1, { lever: 1 });
    expect(b.hovering).toBe(false);
    expect(b.lever).toBeCloseTo(0.5 + CFG.flight.leverSpeed, 6);
    const set = b.lever;
    go(1, {});
    go(1, { burn: true });
    expect(b.power).toBe(1);
    go(1, { vent: true });
    expect(b.lever).toBe(set);
    go(20, { lever: -1 });
    expect([b.lever, b.power]).toEqual([0, 0]);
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
    run(a, 9, { burn: true, vent: false, lever: 0 });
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
  test('saves from before the burner lever open with the lever holding the height', () => {
    const { lever, ...balloon } = toSave(new Simulation('old')).balloon;
    const old = parseSave(JSON.stringify({ ...toSave(new Simulation('old')), format: 1, balloon }))!;
    expect(old.format).toBe(SAVE_FORMAT);
    expect(old.balloon.lever).toBeCloseTo(lever, 9);
    expect(parseSave(JSON.stringify({ ...old, balloon }))).toBeNull();
  });
  test('broken saves are refused', () => {
    const good = toSave(new Simulation('x'));
    for (const bad of ['', '{}', 'null', '[]', JSON.stringify({ ...good, format: 99 }), JSON.stringify({ ...good, balloon: { x: 1 } }), JSON.stringify({ ...good, weather: {} })])
      expect(parseSave(bad)).toBeNull();
  });
});
