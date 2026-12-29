import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { SPECIES } from '../src/data/animals';
import type { Animal, Herd } from '../src/sim/animals';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Two herds that begin with this animal, with the balloon too high to scare them. */
function* find(id: string): Generator<{ s: Simulation; herd: Herd }> {
  const s = new Simulation('3'), hour = id === 'beaver' ? 19 : 12, places: { x: number; z: number }[] = id === 'beaver' ? s.shores.lodges(0, 0, 4000).slice(0, 2) : [];
  while (Math.abs(s.hour - hour) > 0.1) s.time += 2;
  for (let q = 0; q < 6000 && places.length < 2; q++) {
    const i = Math.round(0.6 * Math.sqrt(q) * Math.cos(q * 2.4)), j = Math.round(0.6 * Math.sqrt(q) * Math.sin(q * 2.4)), met = s.shores.herdAt(i, j, hour);
    if (met?.ids[0] === id && !places.includes(met.shore.bank)) places.push(met.shore.bank);
  }
  for (const { x, z } of places) {
    s.teleport(x, z, 250);
    const near = (h: Herd) => apart(h.all[0], { x, z }), [herd] = [...s.wildlife.herds].filter((h) => h.all[0].id === id).sort((a, b) => near(a) - near(b));
    s.wildlife.herds.clear();
    s.wildlife.herds.add(herd);
    yield { s, herd };
  }
}

function watch(s: Simulation, herd: Herd, seconds: number, each: (a: Animal) => void, after?: () => void): void {
  for (let i = 0; i < seconds / CFG.step; i++) {
    s.wildlife.mark();
    s.wildlife.step(s.balloon, CFG.step);
    herd.all.forEach(each);
    after?.();
  }
}

test.each(['squirrel', 'marmot'])('%ss stand guard, vanish in turn and come up from another burrow', (id) => {
  const s = new Simulation('alpha'), { x, z } = s.balloon;
  s.wildlife.herds.clear();
  const herd = s.wildlife.add(x, z, Array<string>(6).fill(id), mulberry(3)), was = new Map(herd.all.map((a) => [a, a.hole!]));
  expect(herd.all.length).toBeGreaterThan(3);
  s.balloon.y = s.land.surface(x, z) + 200;
  let downs = 0, guards = 0, moved = 0;
  const holes = () => new Set(herd.all.map((a) => a.hole!.x + ' ' + a.hole!.z)).size;
  watch(s, herd, 300, (a) => {
    if (a.up === -1 && a.pup > -1) downs++;
    if (a.up === 0 && a.pup < 0) {
      expect(herd.all.some((h) => Math.hypot(h.homeX - a.x, h.homeZ - a.z) < 0.4)).toBe(true);
      if (apart(was.get(a)!, a) > 1) moved++;
      was.set(a, { x: a.x, z: a.z });
    }
    expect(a.state).not.toBe('run'); // or they would warn
    if (a.up > -1) expect(apart(a, { x: a.px, z: a.pz })).toBeLessThan(0.1);
  }, () => {
    const on = herd.all.filter((a) => a.outing?.[0].guards).length;
    expect(on).toBeLessThan(2);
    guards += on;
    const below = herd.all.filter((a) => a.up < 0);
    for (const a of below) for (const o of herd.all) if (a !== o && !a.speed) expect(apart(a, o)).toBeGreaterThan(0.6);
    expect(below.length).toBeLessThanOrEqual(herd.all.length / 2);
  });
  expect(holes()).toBe(herd.all.length);
  expect(downs).toBeGreaterThan(8);
  expect(moved).toBeGreaterThan(3);
  expect(guards * CFG.step).toBeGreaterThan(60);
});

test.each(['otter', 'seal', 'beaver'])('%ss swim out, dive and come back', (id) => {
  let dives = 0, back = 0, all = 0;
  for (const { s, herd } of find(id)) {
    const { far } = SPECIES[id].outings!, out = new Set<Animal>();
    all += herd.all.length;
    watch(s, herd, 300, (a) => {
      if (a.up < 0) {
        expect(a.species.outings, a.id).toBeDefined();
        expect(s.land.footing(a.x, a.z)).toBeLessThan(-0.4);
        if (a.pup === 0) dives++;
      }
      expect(apart(a, a.hole ?? { x: a.homeX, z: a.homeZ })).toBeLessThan(far! + 30);
      expect(apart(a, { x: a.px, z: a.pz })).toBeLessThan(0.1);
      if (a.outing) out.add(a);
      else if (out.delete(a) && apart(a, { x: a.homeX, z: a.homeZ }) < 0.4) back++;
    });
  }
  expect(dives / all).toBeGreaterThan(1.5);
  expect(back / all).toBeGreaterThan(0.7);
});

test('seal pups stay ashore', () => {
  expect(SPECIES.sealPup.outings).toBeUndefined();
});

test('vipers lie still, and crawl to another place now and then', () => {
  const s = new Simulation('alpha'), { x, z } = s.balloon;
  s.wildlife.herds.clear();
  const herd = s.wildlife.add(x, z, ['viper', 'viper'], mulberry(3)), [a] = herd.all;
  s.balloon.y = s.land.surface(x, z) + 200;
  let still = 0, far = 0;
  const steps = 600 / CFG.step;
  watch(s, herd, 600, (o) => { if (o === a && a.speed < 0.12) still++; far = Math.max(far, apart(a, { x: a.homeX, z: a.homeZ })); });
  expect(still / steps).toBeGreaterThan(0.5);
  expect(still / steps).toBeLessThan(0.95);
  expect(far).toBeGreaterThan(8);
});
