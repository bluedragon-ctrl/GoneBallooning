import { expect, test } from 'vitest';
import { CFG } from '../src/config';
import { discoveryName, rarityOf } from '../src/data/photos';
import { WANDERERS, WANDERING } from '../src/data/smallLife';
import { Simulation } from '../src/sim/simulation';

const IDS = Object.keys(WANDERERS) as (keyof typeof WANDERERS)[];
function noon(seed: string): Simulation {
  const s = new Simulation(seed);
  s.weatherOverride = 'clear';
  while (Math.abs(s.hour - 11) > 0.1) s.time += 2;
  s.teleport(s.balloon.x, s.balloon.z, 60);
  return s;
}
const live = (s: Simulation, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    s.time += CFG.step;
    s.airBirds.step(CFG.step);
    each?.();
  }
};
const wandering = (s: Simulation) => s.airBirds.groups.filter((g) => (IDS as string[]).includes(g.birds[0].id));

test('each wanders alone and in the air, without jumps, and flies away in the end', () => {
  const s = noon('alpha'), { balloon: b } = s;
  for (const id of IDS) s.airBirds.wanderers.add(id, b.x + 150, b.z);
  live(s, CFG.step);
  const first = wandering(s);
  expect(first.map((g) => [g.birds.length, g.birds[0].id])).toEqual(IDS.map((id) => [1, id]));
  let jump = 0, low = Infinity;
  live(s, 100, () => {
    for (const { birds: [a] } of first) {
      jump = Math.max(jump, Math.hypot(a.x - a.px, a.y - a.py, a.z - a.pz));
      low = Math.min(low, a.y - s.land.surface(a.x, a.z));
    }
  });
  expect(jump).toBeLessThan(0.5);
  expect(low).toBeGreaterThan(2);
  live(s, 500);
  for (const g of first) expect(s.airBirds.groups).not.toContain(g);
});

test('they come by themselves to the land that suits them, and only there', () => {
  const met = new Set<string>();
  for (const seed of ['alpha', 'heron', '3', 'bravo', 'cedar', 'delta']) {
    const s = noon(seed), seen = new Set<unknown>();
    live(s, 90, () => {
      for (const g of wandering(s)) if (!seen.has(g)) {
        seen.add(g);
        const [{ id, x, z }] = g.birds;
        met.add(id);
        expect(Math.hypot(x - s.balloon.x, z - s.balloon.z)).toBeLessThan(WANDERING.far);
        if (id === 'albatross') expect(s.land.footing(x, z)).toBeLessThan(0);
      }
    });
  }
  expect(met.has('redKite')).toBe(true);
});

test('none come at night', () => {
  const s = new Simulation('alpha');
  while (Math.abs(s.hour - 0.5) > 0.1) s.time += 2;
  live(s, 120);
  expect(wandering(s)).toHaveLength(0);
});

test('the journal counts them, the albatross as rare', () => {
  expect(discoveryName({ kind: 'animal', id: 'redKite' })).toBe('Red kites');
  expect(rarityOf({ kind: 'animal', id: 'albatross' })).toBe('rare');
  expect(rarityOf({ kind: 'animal', id: 'snowPetrel' })).toBe('common');
});
