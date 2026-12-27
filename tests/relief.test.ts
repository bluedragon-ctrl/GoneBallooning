import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { WEATHER } from '../src/data/windAndWeather';
import { levelLever, neutralHeat, newBalloon, stepFlight } from '../src/sim/flight';
import type { Land } from '../src/sim/land';
import { Relief } from '../src/sim/relief';
import { nextTimeAt } from '../src/sim/time';
import { sunAt, type Sun } from '../src/sim/sun';
import { Simulation } from '../src/sim/simulation';

const over = (h: (x: number, z: number) => number) => new Relief({ surface: h } as unknown as Land);
const valley = (width: number) => over((_, z) => Math.min(70, 70 * (z / width) ** 2)); // runs along x
const NIGHT: Sun = { x: 1, z: 0, power: 0 }, sun = (hour: number, dark = 0) => sunAt(hour, dark, { ...NIGHT });
const blow = (r: Relief, x: number, z: number, y = 5, at = [0, 0]) => r.shape({ x, y: 9, z }, at[0], at[1], y, NIGHT);

test('flat land and high air leave the wind alone', () => {
  expect(blow(over(() => 10), 5, 3, 12)).toMatchObject({ x: 5, z: 3 });
  expect(Math.abs(blow(over(() => 10), 5, 3, 12).y)).toBe(0);
  expect(blow(valley(100), 5, 3, 260)).toMatchObject({ x: 5, z: 3 });
  expect(Math.abs(blow(valley(100), 5, 3, 260).y)).toBe(0);
});

test('a valley turns the wind along itself, both ways, and is calm when it blows across', () => {
  const r = valley(140);
  for (const s of [1, -1]) {
    const w = blow(r, 4 * s, 5);
    expect(w.x * s).toBeGreaterThan(4);
    expect(Math.abs(w.z)).toBeLessThan(1);
  }
  const across = blow(r, 0, 6);
  expect(Math.hypot(across.x, across.z)).toBeLessThan(1.5);
});

test('a narrow pass is faster than a wide valley', () => {
  expect(blow(valley(80), 6, 0).x).toBeGreaterThan(8);
  expect(blow(valley(80), 6, 0).x).toBeGreaterThan(blow(valley(200), 6, 0).x * 1.2);
});

test('air rises up a slope, sinks less behind it, and both fade with height', () => {
  const r = over((x) => Math.max(0, x * 0.5 + 200)), up = blow(r, 6, 0, 205).y, down = blow(r, -6, 0, 205).y;
  expect(up).toBeGreaterThan(2);
  expect(down).toBeLessThan(-0.8);
  expect(-down).toBeLessThan(up);
  expect(blow(r, 6, 0, 300).y).toBeLessThan(up / 2);
  expect(blow(r, 60, 0, 205).y).toBe(CFG.relief.maxLift);
});

test('the marked lever position also holds the height in rising air', () => {
  const b = newBalloon(0, 100, 0);
  Object.assign(b, { lever: levelLever(100, 1.5), heat: neutralHeat(100) - 0.06, hovering: false });
  for (let i = 0; i < 3600; i++) stepFlight(b, { burn: false, vent: false, lever: 0 }, { x: 0, y: 1.5, z: 0 }, { height: () => 0 }, CFG.step);
  expect(b.y).toBeCloseTo(100, 2);
});

test('real mountains: valleys, lift and sink all occur, change smoothly, and plains change it only by what grows there', () => {
  const s = new Simulation(11), w = { x: 0, y: 0, z: 0 }, free = { x: 0, z: 0 };
  let turned = 0, lift = 0, sink = 0, fast = 0, high = 0, plain = 0, plainChanged = 0, jump = 0;
  for (let i = 0; i < 40000; i++) {
    const x = (i % 200) * 45 - 4500, z = Math.floor(i / 200) * 45 - 4500, y = s.land.surface(x, z) + 15, mount = s.land.at(x, z).mount;
    s.wind.at(x, z, y, 0, 1, free);
    s.windAt(x, z, y, w);
    const change = Math.hypot(w.x - free.x, w.z - free.z), k = Math.hypot(w.x, w.z) / Math.hypot(free.x, free.z);
    if (mount > 0.5) {
      high++;
      if (change > 2) turned++;
      if (w.y > 0.5) lift++;
      if (w.y < -0.3) sink++;
      if (k > 1.15) fast++;
    } else if (s.land.nearMountains(x, z) < 0.5) { // foothills may stir the wind a little
      plain++;
      const by = s.relief.overGround(x, z, y); // slower over trees, faster over open land
      if (Math.hypot(w.x - free.x * by, w.z - free.z * by) > 1 || Math.abs(w.y) > 0.3) plainChanged++;
    }
    const old = { ...w };
    s.windAt(x + 3, z, y, w);
    if (y - s.land.surface(x + 3, z) < CFG.groundCalm.top - 4) continue; // up a cliff into the calm air at the ground
    jump = Math.max(jump, Math.hypot(w.x - old.x, w.y - old.y, w.z - old.z));
  }
  const share = { high, plain, turned: turned / high, lift: lift / high, sink: sink / high, fast: fast / high, plainChanged: plainChanged / plain, jump };
  expect(share.turned).toBeGreaterThan(0.1);
  expect(share.lift).toBeGreaterThan(0.1);
  expect(share.sink).toBeGreaterThan(0.1);
  expect(share.fast).toBeGreaterThan(0.01);
  expect(share.plainChanged).toBeLessThan(0.1);
  expect(jump).toBeLessThan(3 * (1 + CFG.ground.tops.faster)); // on tops all wind is that much faster, and so are its changes
});

test('sunny slopes: east in the morning, south at noon, west later, most in the early afternoon, nothing at night', () => {
  // each hill side falls towards the named direction; x points east, z south
  const side = { east: over((x) => 500 - 0.3 * x), west: over((x) => 500 + 0.3 * x), south: over((_, z) => 500 - 0.3 * z), north: over((_, z) => 500 + 0.3 * z) };
  const lift = (to: keyof typeof side, hour: number, dark = 0, y = 530) => side[to].sunLift(0, 0, y, sun(hour, dark));
  expect(lift('east', 9)).toBeGreaterThan(0.4);
  expect(lift('west', 9)).toBe(0);
  expect(lift('west', 16)).toBeGreaterThan(1);
  expect(lift('east', 16)).toBe(0);
  expect(lift('south', 13)).toBeGreaterThan(1.8);
  expect(lift('south', 13)).toBeGreaterThan(lift('south', 9) * 1.5);
  for (const hour of [0, 3, 5, 20, 23]) for (const to of ['east', 'west', 'south', 'north'] as const) expect(lift(to, hour)).toBe(0);
  for (let hour = 0; hour < 24; hour++) expect(lift('north', hour)).toBe(0);
  expect(lift('south', 13, WEATHER.cloudy.dark)).toBeLessThan(lift('south', 13) * 0.8);
  expect(lift('south', 13, WEATHER.storm.dark)).toBe(0);
  expect(lift('south', 13, 0, 640)).toBeGreaterThan(0.5); // still felt 140 m up in the afternoon, not in the morning
  expect(lift('south', 7.5, 0, 640)).toBe(0);
  expect(over(() => 10).sunLift(0, 0, 20, sun(13))).toBe(0);
});

test('sun lift is common over the hills of the plains, gentle, and changes smoothly', () => {
  for (const seed of ['11', 'a', 'b']) {
    const s = new Simulation(seed), all: number[] = [];
    s.time = nextTimeAt(0, 14);
    let jump = 0;
    for (let i = 0; i < 10000; i++) {
      const x = (i % 100) * 130, z = Math.floor(i / 100) * 130;
      if (s.land.at(x, z).mount > 0) continue;
      const y = s.land.surface(x, z) + 30, v = s.sunLift(x, z, y);
      all.push(v);
      jump = Math.max(jump, Math.abs(s.sunLift(x + 3, z, y) - v));
    }
    const felt = all.filter((v) => v > 0.5).length / all.length;
    expect(felt).toBeGreaterThan(0.1);
    expect(felt).toBeLessThan(0.4);
    expect(Math.max(...all)).toBeLessThanOrEqual(CFG.sunLift.most);
    expect(jump).toBeLessThan(0.8);
  }
});
