import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { FOLK, LIVES } from '../src/data/villagers';
import { Simulation } from '../src/sim/simulation';
import { nextTimeAt } from '../src/sim/time';
import type { Lived } from '../src/sim/villageFolk';
import { holds } from '../src/sim/villagePlan';
import { doorstep } from '../src/sim/villageWays';
import type { Village } from '../src/sim/villages';
import { FOLK_FIGURES } from './folk-figures';

const sim = new Simulation('a'), all = sim.villages.around(0, 0, 13000);
/** Brings the balloon beside a village at some hour; above = metres over its middle. */
function visit(v: Village, hour: number, above = 300, x = 0, z = 0): Lived {
  sim.time = nextTimeAt(0, hour);
  Object.assign(sim.balloon, { x: v.x + x, z: v.z + z, y: v.y + above });
  sim.folk.lived.clear();
  sim.folk.populate(sim.balloon, hour, 0);
  return sim.folk.lived.get(v.id)!;
}
const live = (seconds: number, wet = 0, each?: () => void) => {
  for (let k = 0; k < seconds / CFG.step; k++) {
    sim.time += CFG.step;
    sim.folk.step(sim.balloon, sim.hour, wet, CFG.step);
    each?.();
  }
};
const outside = (l: Lived) => l.people.filter((p) => p.shown > 0.5).length;

test('people are about by day, at home at night, and in the rain', () => {
  for (const v of all) {
    const day = visit(v, 10), n = day.people.length;
    expect(n, v.id).toBeGreaterThanOrEqual(8);
    expect(n, v.id).toBeLessThanOrEqual(12);
    expect(outside(day), v.id).toBeGreaterThan(n * 0.5);
    expect(outside(visit(v, 23)), v.id).toBe(0);
  }
  const l = visit(all[0], 15);
  live(150, 1);
  expect(outside(l)).toBeLessThan(2);
});

test('everybody finds home in the evening', () => {
  for (const v of all.slice(0, 5)) {
    const l = visit(v, 17);
    live(50 * 4.2);
    expect(outside(l), v.id).toBe(0);
  }
});

test('nobody jumps, or walks through houses and fences, and they get around', () => {
  for (const v of all.slice(0, 6)) {
    const l = visit(v, 8.5), walls = [...v.plan.houses, ...v.plan.pens, ...v.plan.orchards], met = l.people.map(() => new Set<string>()), doors = v.plan.houses.map(doorstep);
    live(150, 0, () => l.people.forEach((p, i) => {
      if (Math.hypot(p.x - p.px, p.z - p.pz) > LIVES[p.role].walk * FOLK.hurry * 1.2 * CFG.step) expect.fail(`${p.role} jumps`);
      const at = p.stop!.at, w = Math.hypot(p.x - v.x - at[0], p.z - v.z - at[1]) > 7 && walls.find((h) => holds(h, p.x - v.x, p.z - v.z, -0.3)); // corner houses have a yard before their door
      if (w && !doors.some((d) => Math.hypot(p.x - v.x - d[0], p.z - v.z - d[1]) < 5)) expect.fail(`${v.id}: ${p.role} in ${JSON.stringify({ ...w, model: 0 })}`);
      met[i].add(`${Math.round(p.x / 8)} ${Math.round(p.z / 8)}`);
    }));
    expect(met.filter((s) => s.size > 3).length, v.id).toBeGreaterThan(l.people.length / 2);
  }
});

test('animals keep to their pens, and hens go in for the night', () => {
  let pens = 0;
  for (const v of all) {
    pens += v.plan.pens.length;
    for (const p of v.plan.pens) expect([...v.plan.houses, ...v.plan.fields].some((h) => holds(h, p.x, p.z)), v.id).toBe(false);
  }
  expect(pens / all.length).toBeGreaterThan(1.8);
  for (const v of all.slice(0, 6)) {
    const l = visit(v, 14);
    expect(l.kept.length, v.id).toBeGreaterThan(6);
    live(120, 0, () => { for (const { animal: a, pen } of l.kept) if (pen && !holds(pen, a.x - v.x, a.z - v.z)) expect.fail(`${a.id} left its pen`); });
    for (const { animal: a, pen } of l.kept) if (!pen) expect(v.plan.houses.some((h) => holds(h, a.x - v.x, a.z - v.z, -0.2)), a.id).toBe(false);
    expect(visit(v, 23).kept.filter((k) => k.out && k.animal.id !== 'dog' && k.animal.size > 0)).toHaveLength(0);
  }
});

test('they look up at a low balloon for a while, then go on, and hens run', () => {
  const v = all.find((o) => visit(o, 10).kept.some((k) => k.animal.id === 'hen'))!;
  let l = visit(v, 10), hen = l.kept.find((k) => k.animal.id === 'hen')!;
  l = visit(v, 10, 12, hen.x, hen.z);
  hen = l.kept.find((k) => k.animal.id === 'hen')!;
  const p = l.people.filter((q) => q.shown === 1 && !q.sits).sort((a, b) => Math.hypot(a.x - sim.balloon.x, a.z - sim.balloon.z) - Math.hypot(b.x - sim.balloon.x, b.z - sim.balloon.z))[0];
  Object.assign(sim.balloon, { x: p.x + 14, z: p.z, y: sim.land.ground(p.x, p.z) + 14 });
  live(3);
  expect(p.looks).toBeGreaterThan(0.95);
  expect(Math.cos(p.dir)).toBeGreaterThan(0.9); // towards the balloon
  live(FOLK.looks.seconds[1] * FOLK.looks.child);
  expect(p.looks).toBeLessThan(0.05);
  const { animal: a } = hen, was = { x: a.x, z: a.z };
  Object.assign(sim.balloon, { x: a.x + 2, z: a.z, y: sim.land.ground(a.x, a.z) + 4 });
  live(3);
  expect(Math.hypot(a.x - was.x, a.z - was.z)).toBeGreaterThan(4);
});

test('nobody stands in the basket, and skipping time brings them in and out', () => {
  const v = all[0], l = visit(v, 9.5);
  Object.assign(sim.balloon, { y: sim.land.ground(v.x, v.z) });
  live(5);
  for (const p of l.people) if (p.shown === 1 && !p.sits) expect(Math.hypot(p.x - sim.balloon.x, p.z - sim.balloon.z)).toBeGreaterThan(FOLK.basket - 0.6);
  for (let k = 0; k < 120; k++) sim.folk.step(sim.balloon, 23, 0, CFG.step, true);
  expect(outside(l)).toBe(0);
  for (let k = 0; k < 120; k++) sim.folk.step(sim.balloon, 10, 0, CFG.step, true);
  expect(outside(l)).toBeGreaterThan(l.people.length / 2);
});

test('people are simple models that stand on the ground', () => {
  for (const [name, { facets, low, high }] of Object.entries(FOLK_FIGURES())) {
    expect(facets, name).toBeLessThan(400);
    expect(Math.abs(low), name).toBeLessThan(0.12);
    expect(high, name).toBeLessThan(2.75);
  }
});
