import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import type { Animal, Herd } from '../src/sim/animals';
import { Simulation } from '../src/sim/simulation';

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const set = (s: Simulation, hour: number) => { while (Math.abs(s.hour - hour) > 0.1) s.time += 2; };
/** The nearest herd that begins with this animal, alone in the world, with the balloon too high to scare it. */
function find(id: string, seed: string, hour = 10): { s: Simulation; herd: Herd } {
  const s = new Simulation(seed);
  s.weatherOverride = 'clear';
  set(s, hour);
  for (let q = 0; q < 6000; q++) {
    const i = Math.round(0.6 * Math.sqrt(q) * Math.cos(q * 2.4)), j = Math.round(0.6 * Math.sqrt(q) * Math.sin(q * 2.4)), met = s.shores.herdAt(i, j, hour);
    if (met?.ids[0] !== id) continue;
    s.teleport(met.shore.bank.x, met.shore.bank.z, 250);
    const near = (h: Herd) => apart(h.all[0], met.shore.bank), [herd] = [...s.wildlife.herds].filter((h) => h.all[0].id === id && h.all.length > 2).sort((a, b) => near(a) - near(b));
    if (!herd) continue;
    s.wildlife.herds.clear();
    s.wildlife.herds.add(herd);
    return { s, herd };
  }
  throw new Error('none met: ' + id);
}
/** Lives on until something is so, at most so many seconds. */
function until(s: Simulation, seconds: number, done: () => boolean): boolean {
  for (let i = 0; i < seconds / CFG.step; i++) {
    s.wildlife.mark();
    s.wildlife.step(s.balloon, CFG.step);
    if (done()) return true;
  }
  return false;
}
const airborne = ({ all }: Herd) => all.every((a) => a.up > 8), down = ({ all }: Herd) => all.every((a) => !a.air && a.up === 0);
const setOff = (s: Simulation, herd: Herd) => {
  herd.flock!.due = 0;
  expect(until(s, 200, () => airborne(herd)), 'rises').toBe(true);
};
const suits = (s: Simulation, a: Animal) => {
  const deep = s.land.footing(a.x, a.z);
  if (a.species.swims) expect(deep).toBeLessThanOrEqual(a.species.lowest);
  else expect(deep).toBeGreaterThan(0);
};

test.each([['drake', 'alpha'], ['goose', 'heron'], ['pelican', '3']])('a flock (%s) rises together, stays together and comes down at another water', (id, seed) => {
  const { s, herd } = find(id, seed), [lead] = herd.all;
  until(s, 1, () => false);
  const from = { x: lead.x, z: lead.z }, height = new Map<Animal, number>();
  setOff(s, herd);
  expect(until(s, 120, () => {
    for (const a of herd.all) {
      const y = s.land.surface(a.x, a.z) + a.up;
      if (a.up > 0) expect(Math.abs(y - (height.get(a) ?? y))).toBeLessThan(0.5); // nobody jumps
      height.set(a, y);
      if (lead.air && apart(lead, lead.air) > 80) expect(apart(a, lead)).toBeLessThan(70);
    }
    return down(herd);
  }), 'lands').toBe(true);
  expect(apart(lead, from)).toBeGreaterThan(80);
  for (const a of herd.all) {
    suits(s, a);
    expect(apart(a, lead)).toBeLessThan(40);
  }
});

test('in the evening a flock returns to its roost, and stays there for the night', () => {
  const { s, herd } = find('goose', 'heron'), [lead] = herd.all;
  until(s, 1, () => false);
  setOff(s, herd);
  expect(until(s, 120, () => down(herd))).toBe(true);
  expect(apart(lead, herd.flock!)).toBeGreaterThan(80);
  set(s, 20);
  s.wildlife.populate(s.balloon, { hour: 20, dark: 0 });
  for (const h of s.wildlife.herds) if (h !== herd) s.wildlife.herds.delete(h);
  setOff(s, herd);
  expect(until(s, 120, () => down(herd))).toBe(true);
  expect(apart(lead, herd.flock!)).toBeLessThan(15);
  herd.flock!.due = 0;
  expect(until(s, 60, () => herd.all.some((a) => a.up > 0))).toBe(false);
});

test('one that has lost the others flies back to them', () => {
  const { s, herd } = find('drake', 'alpha'), [lead, , lost] = herd.all;
  until(s, 1, () => false);
  setOff(s, herd);
  lost.air = undefined; // comes down somewhere on the way
  Object.assign(lost, { state: 'run', left: 1 });
  expect(until(s, 120, () => down(herd) && apart(lost, lead) < 40)).toBe(true);
  suits(s, lost);
});

test('they keep clear of the balloon in the air, and it scares them where they land', () => {
  const { s, herd } = find('goose', 'heron'), [lead] = herd.all, b = s.balloon;
  until(s, 1, () => false);
  setOff(s, herd);
  Object.assign(b, { x: lead.x + 60 * Math.cos(lead.dir), z: lead.z - 60 * Math.sin(lead.dir), y: lead.air!.high - 5, vx: 0, vz: 0 });
  let least = Infinity;
  until(s, 12, () => {
    for (const a of herd.all) least = Math.min(least, apart(a, b));
    return false;
  });
  expect(least).toBeGreaterThan(7);
  const to = lead.air!;
  Object.assign(b, { x: to.x, z: to.z, y: s.land.surface(to.x, to.z) + 12 });
  expect(until(s, 60, () => !lead.air)).toBe(true);
  expect(lead.up).toBeGreaterThan(0);
  expect(lead.state).toBe('run');
  b.y += 300;
  expect(until(s, 120, () => down(herd))).toBe(true);
});
