import { expect, test } from 'vitest';
import { BELLS } from '../src/data/villages';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';
import { Bells, belfry, rings } from '../src/sound/bells';

const sim = new Simulation('a'), all = sim.villages.around(0, 0, 13000), towers = all.flatMap((v) => belfry(v) ?? []), DT = 1 / 60;
/** Everything one bell plays between two hours. */
function heard(b: (typeof towers)[number], from: number, hours: number, day = 0): string[] {
  const out: string[] = [], start = nextTimeAt(day * 1200, from);
  for (let t = start; t < start + hours * 50; t += DT) out.push(...rings(b, t, DT));
  return out;
}

test('villages in the woods always have a bell, all bells differ in pitch, and all three kinds are met', () => {
  for (const v of all) if (v.home !== 'Meadow') expect(belfry(v), v.id).not.toBeNull();
  expect(towers.length).toBeGreaterThan(5);
  expect(new Set(towers.map((b) => b.kind.stroke)).size).toBe(3);
  expect(new Set(towers.map((b) => b.pitch)).size).toBe(towers.length);
});

test('bells strike the hour at 6, 9, 12, 15 and 18, are silent in between, and ring once in the evening', () => {
  const b = towers[0], { stroke, ring } = b.kind;
  for (const [hour, many] of [[6, 6], [9, 9], [12, 12], [15, 3], [18, 6]]) expect(heard(b, hour - 0.1, 0.65).filter((c) => c !== ring), `${hour}`).toEqual(Array(many).fill(stroke));
  expect(heard(b, 7, 1.9)).toEqual([]);
  expect(heard(b, 18.4, 11)).toEqual([ring]);
});

test('two bells ring on one day in seven', () => {
  const days = Array.from({ length: 14 }, (_, day) => heard(towers[0], 12.6, 0.3, day).filter((c) => c === 'bellPair').length);
  expect(days.reduce((s, n) => s + n, 0)).toBe(2);
});

test('they are heard only near a village and while the clock runs at its normal pace', () => {
  const listen = (away: number, steady: boolean) => {
    const bells = new Bells(sim), b = towers[0], out = [];
    sim.time = nextTimeAt(0, 8.95);
    for (let t = 0; t < 25; t += DT) { sim.time += DT; out.push(...bells.update(steady, { x: b.x + away, y: b.y, z: b.z })); }
    return out.filter((c) => Math.hypot(c.from().x - b.x, c.from().z - b.z) < 1);
  };
  expect(listen(500, true)).toHaveLength(9);
  expect(listen(BELLS.reach + 200, true)).toHaveLength(0);
  expect(listen(100, false)).toHaveLength(0);
});
