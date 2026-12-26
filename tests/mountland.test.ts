import { expect, test } from 'vitest';
import { landmarkKind } from '../src/data/landmarks';
import { PrayerFlags } from '../src/render/prayerFlags';
import { Simulation } from '../src/sim/simulation';

const worlds = ['1', '2', '3'].map((seed) => new Simulation(seed));
const KINDS = ['prayerFlags', 'wizardTower', 'castle', 'monastery', 'dwarfGate'];
const found = worlds.flatMap((s) => s.landmarks.around(0, 0, 15000).filter((l) => KINDS.includes(l.kind)).map((l) => ({ s, l })));

test('all landmarks of the Mountains are found there, away from waterfalls', () => {
  expect([...new Set(found.map(({ l }) => l.kind))].sort()).toEqual([...KINDS].sort());
  for (const { s, l } of found) {
    expect(s.land.nameAt(l.x, l.z), l.id).toBe('Mountains');
    expect(s.land.falls.near(l.x, l.z, landmarkKind(l.kind).radius), l.id).toBeFalsy();
  }
});

test('the monastery and the dwarf gate stand with their back to a hillside, and their way in is not buried', () => {
  const backed = found.filter(({ l }) => landmarkKind(l.kind).against);
  expect(backed.length).toBeGreaterThan(5);
  for (const { s, l } of backed) {
    const c = Math.cos(l.turn), q = Math.sin(l.turn), ground = (u: number, v: number) => s.land.ground(l.x + u * c + v * q, l.z - u * q + v * c) - l.y;
    expect(ground(0, -45), l.id).toBeGreaterThan(landmarkKind(l.kind).against! - 1);
    expect(ground(0, -9), l.id).toBeLessThan(4.2); // the threshold of the gate
    for (const u of [-22, 0, 22]) { expect(ground(u, 26), l.id).toBeGreaterThan(-14); expect(ground(u, 26), l.id).toBeLessThan(4.2); } // its steps reach the ground
  }
});

test('prayer flags hang down when it is calm, stream with the wind, and their lines end just above the ground', () => {
  const lines = landmarkKind('prayerFlags').flags!, f = new PrayerFlags(lines, (x) => -0.2 * x), at = f.mesh.geometry.attributes.position;
  /** How far the lower edges of the flags lie from their upper ones, on average. */
  const hang = () => { const sum = [0, 0, 0]; let n = 0; for (let i = 0; i < at.count; i += 24, n++) { sum[0] += at.getX(i + 7) - at.getX(i); sum[1] += at.getY(i + 7) - at.getY(i); sum[2] += at.getZ(i + 7) - at.getZ(i); } return sum.map((v) => v / n); };
  f.update(0, 0, 0, 1, true);
  expect(hang()[1]).toBeLessThan(-1.1);
  const last = at.count - 1, end = lines[lines.length - 1];
  expect(at.getX(last)).toBeCloseTo(end.x);
  expect(at.getY(last) + 0.2 * end.x).toBeGreaterThan(1.2);
  expect(at.getY(last) + 0.2 * end.x).toBeLessThan(2.2);
  for (let i = 0; i < 20; i++) f.update(0, 5, i, 1);
  expect(hang()[2], 'along z').toBeGreaterThan(0.7);
  expect(Math.abs(hang()[0])).toBeLessThan(0.3);
});
