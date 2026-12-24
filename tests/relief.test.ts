import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { levelLever, neutralHeat, newBalloon, stepFlight } from '../src/sim/flight';
import type { Land } from '../src/sim/land';
import { Relief } from '../src/sim/relief';
import { Simulation } from '../src/sim/simulation';

const over = (h: (x: number, z: number) => number) => new Relief({ surface: h } as unknown as Land);
const valley = (width: number) => over((_, z) => Math.min(70, 70 * (z / width) ** 2)); // runs along x
const blow = (r: Relief, x: number, z: number, y = 5, at = [0, 0]) => r.shape({ x, y: 9, z }, at[0], at[1], y);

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
  for (let i = 0; i < 3600; i++) stepFlight(b, { burn: false, vent: false, lever: 0 }, { x: 0, y: 1.5, z: 0 }, () => 0, CFG.step);
  expect(b.y).toBeCloseTo(100, 2);
});

test('real mountains: valleys, lift and sink all occur, change smoothly, and plains stay as they were', () => {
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
    } else if (mount === 0) {
      plain++;
      if (change > 1 || Math.abs(w.y) > 0.3) plainChanged++;
    }
    const old = { ...w };
    s.windAt(x + 3, z, y, w);
    jump = Math.max(jump, Math.hypot(w.x - old.x, w.y - old.y, w.z - old.z));
  }
  const share = { high, plain, turned: turned / high, lift: lift / high, sink: sink / high, fast: fast / high, plainChanged: plainChanged / plain, jump };
  expect(share.turned).toBeGreaterThan(0.1);
  expect(share.lift).toBeGreaterThan(0.1);
  expect(share.sink).toBeGreaterThan(0.1);
  expect(share.fast).toBeGreaterThan(0.01);
  expect(share.plainChanged).toBeLessThan(0.1);
  expect(jump).toBeLessThan(3);
});
