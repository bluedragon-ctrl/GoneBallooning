import { expect, test } from 'vitest';
import { GIANTS, SPECIES } from '../src/data/animals';
import { HERD_NAMES, LANDING, RARE_ANIMALS, SKIP_TO } from '../src/data/landing';
import { landmarkKind } from '../src/data/landmarks';
import type { Animal } from '../src/sim/animals';
import { Simulation } from '../src/sim/simulation';
import { DAY_SECONDS, nextTimeAt } from '../src/sim/time';
import { Skip } from '../src/ui/landing';
import { surroundings } from '../src/ui/surroundings';

/** A world whose balloon stands on the ground. */
function landed(seed: string): Simulation {
  const sim = new Simulation(seed), b = sim.balloon;
  Object.assign(b, { y: sim.land.surface(b.x, b.z) + 0.1, heat: 0.2, lever: 0, hovering: false });
  for (let i = 0; i < 120; i++) sim.step({ burn: false, vent: false, lever: 0 });
  return sim;
}

test('every herd has a name, and only the rare ones are secret', () => {
  const giants = GIANTS.flatMap((g) => [g.id, ...(g.herd ?? [])]);
  for (const id of Object.keys(SPECIES)) expect(HERD_NAMES.has(id) || RARE_ANIMALS.includes(id) || giants.includes(id), id).toBe(true);
  for (const id of [...HERD_NAMES.keys(), ...RARE_ANIMALS]) expect(SPECIES[id], id).toBeDefined();
});

test('a skip ends exactly at the wanted hour, never runs backwards, and takes a few seconds', () => {
  for (const { hour } of SKIP_TO) {
    const skip = new Skip(), to = nextTimeAt(100, hour);
    skip.start(100, to);
    let last = 100, steps = 0;
    while (skip.on) {
      const t = skip.next();
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
      steps++;
    }
    expect(last).toBe(to);
    expect(steps / 60).toBeGreaterThan(1.5);
    expect(steps / 60).toBeLessThan(10);
  }
});

test('while time is skipped the balloon rests, the clock and the weather go on, and the herds of the new hour come', () => {
  const sim = landed('rest'), b = sim.balloon, { x, y, z, heat, distance } = b, skip = new Skip(), to = nextTimeAt(sim.time, 23);
  skip.start(sim.time, to);
  while (skip.on) sim.rest(skip.next());
  expect(sim.time).toBe(to);
  expect({ x: b.x, y: b.y, z: b.z, heat: b.heat, distance: b.distance }).toEqual({ x, y, z, heat, distance });
  expect(sim.wildlife.herds.size).toBeGreaterThan(0);
  const other = new Simulation('rest');
  other.time = to;
  expect(sim.weatherId).toBe(other.weatherId);
  for (const h of sim.wildlife.herds) if (h.giant) expect(h.all.length).toBeGreaterThan(0);
  // a day later everything still works
  skip.start(sim.time, sim.time + DAY_SECONDS);
  while (skip.on) sim.rest(skip.next());
  expect(sim.wildlife.herds.size).toBeLessThan(400);
});

test('near things are named with their way, rare ones far off are only hinted at', () => {
  for (const seed of ['one', 'two', 'three']) {
    const sim = landed(seed), b = sim.balloon, all = sim.landmarks.around(b.x, b.z, LANDING.reach);
    const told = surroundings(sim), named = told.filter((s) => s.where).map((s) => s.what);
    for (const l of all) if (landmarkKind(l.kind).rarity !== 'common' && Math.hypot(l.x - b.x, l.z - b.z) > LANDING.plain) expect(named).not.toContain(landmarkKind(l.kind).name);
    expect(told.length).toBeLessThanOrEqual(LANDING.landmarks + LANDING.animals + 3);
  }
  const sim = landed('one'), b = sim.balloon, put = (id: string, dx: number, dz: number) => sim.wildlife.herds.add({ all: [{ species: SPECIES[id], x: b.x + dx, z: b.z + dz } as Animal] });
  sim.wildlife.herds.clear();
  put('sheep', 0, -300);
  put('lamb', 500, 0);
  put('whiteStag', 400, 0);
  const animals = surroundings(sim).filter((s) => !s.where || s.what === 'Sheep' || s.what === 'White stag').map((s) => [s.what, s.where]);
  expect(animals).toContainEqual(['Sheep', '300 m north']);
  expect(animals).toContainEqual(['Something rare lives around here', undefined]);
  expect(animals.filter(([what]) => what === 'Sheep').length).toBe(1);
  sim.wildlife.herds.clear();
  put('whiteStag', 100, 0);
  expect(surroundings(sim)).toContainEqual({ what: 'White stag', where: '100 m east' });
});
