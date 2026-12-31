import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { SPECIES } from '../src/data/animals';
import { YOUNG } from '../src/data/photos';
import type { Animal, Herd } from '../src/sim/animals';
import { Simulation } from '../src/sim/simulation';

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const middle = ({ all }: Herd) => ({ x: all.reduce((s, a) => s + a.x, 0) / all.length, z: all.reduce((s, a) => s + a.z, 0) / all.length });
/** The balloon is too high to scare anyone, and the same herds stay. */
const above = (seed: string) => {
  const s = new Simulation(seed);
  s.balloon.y = s.land.surface(s.balloon.x, s.balloon.z) + 200;
  return { s, herds: [...s.wildlife.herds].filter((h) => h.roam) };
};
const live = (s: Simulation, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) { s.wildlife.step(s.balloon, CFG.step); each?.(); }
};

test('herds go from place to place and stay together, the young near the others', () => {
  const moved: number[] = [], wide: number[] = [], young: number[] = [];
  for (const seed of ['alpha', 'heron']) {
    const { s, herds } = above(seed), from = herds.map(middle);
    expect(herds.length).toBeGreaterThan(8);
    live(s, 300);
    herds.forEach((h, i) => {
      moved.push(apart(middle(h), from[i]));
      if (h.all.length > 1) wide.push(Math.max(...h.all.map((a) => apart(a, middle(h)))));
      for (const a of h.all) if (YOUNG.includes(a.id) && h.all.length > 1) young.push(Math.min(...h.all.filter((o) => o !== a).map((o) => apart(o, a))));
      for (const a of h.all) if (!a.species.swims && !a.up) expect(s.land.footing(a.x, a.z)).toBeGreaterThan(a.species.lowest - 0.5); // those in the air may be over water
    });
  }
  expect(median(moved)).toBeGreaterThan(40);
  expect(median(wide)).toBeLessThan(12);
  expect(median(young)).toBeLessThan(6);
});

test('about a third of the herds are on their way when first met', () => {
  let going = 0, all = 0;
  for (let i = 0; i < 12; i++) {
    const { s, herds } = above('way ' + i);
    live(s, 0.1);
    all += herds.length;
    going += herds.filter((h) => h.roam!.trip).length;
  }
  expect(going / all).toBeGreaterThan(0.2);
  expect(going / all).toBeLessThan(0.5);
});

test('water birds swim along the shore and never leave the water', () => {
  let trips = 0;
  for (const seed of ['bravo', 'delta']) {
    const { s, herds } = above(seed), afloat = herds.filter((h) => h.all[0].species.swims);
    live(s, 150, () => {
      for (const h of afloat) {
        if (h.roam!.trip?.time === CFG.step) trips++;
        for (const a of h.all) if (a.up === 0) expect(s.land.footing(a.x, a.z)).toBeLessThanOrEqual(a.species.lowest);
      }
    });
  }
  expect(trips).toBeGreaterThan(0);
});

test('a scared herd gives up its way and gathers where the first one stops', () => {
  const { s, herds } = above('alpha'), h = herds.find(({ all }) => all.length > 3 && !all[0].species.flies && !all[0].species.swims && all[0].species.body !== 'hare')!, [lead] = h.all;
  h.all.forEach((a: Animal, i) => Object.assign(a, { state: 'run', left: 5, turnTo: i }));
  live(s, 1);
  expect(h.roam!.trip).toBeUndefined();
  live(s, 5);
  h.roam!.rest = 1000;
  live(s, 90);
  expect(apart(h.roam!, lead)).toBeLessThan(2 * h.roam!.reach);
  expect(median(h.all.map((a) => apart(a, lead)))).toBeLessThan(2 * h.roam!.reach);
});

test('a galloping herd stays together', () => {
  const wide: number[] = [];
  for (const seed of ['alpha', 'cedar', 'heron', 'bravo', 'delta', 'echo', 'maple', 'otter']) {
    const { s, herds } = above(seed), all = herds.filter((h) => h.all[0].species.gallops && h.all.length > 2);
    for (const h of all) h.all.forEach((a, i) => Object.assign(a, { state: 'run', left: 8, turnTo: 1 + i * 0.05 }));
    live(s, 8);
    for (const h of all) wide.push(median(h.all.map((a) => apart(a, h.all[0]))));
  }
  expect(wide.length).toBeGreaterThan(2);
  expect(Math.max(...wide)).toBeLessThan(25);
});

test('burrows, dens and giants keep their places', () => {
  for (const id of ['squirrel', 'marmot', 'otter', 'beaver', 'seal', 'griffin', 'grovewalker', 'mammoth', 'centaur']) expect(SPECIES[id].travels, id).toBeUndefined();
  for (const h of above('alpha').s.wildlife.herds) if (h.pen || h.giant) expect(h.roam).toBeUndefined();
});
