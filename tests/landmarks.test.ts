import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { BIOMES } from '../src/data/biomes';
import { LANDMARKS, landmarkKind, type LandmarkId } from '../src/data/landmarks';
import { blocksGeometry, LANDMARK_GEOMETRY } from '../src/render/landmarkModels';
import { blocksOf, heightOf, WIDEST, type Landmark } from '../src/sim/landmarks';
import { Plants } from '../src/sim/plants';
import { Stream } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { solidGap } from './solid-gap';

const IDS = Object.keys(LANDMARKS) as LandmarkId[];

describe('places', () => {
  const seeds = ['10', '2', 'map'];
  test('the same seed puts the same landmarks in the same places, whichever way you come', () => {
    const a = new Simulation('landmarks'), b = new Simulation('landmarks'), { x, z } = a.balloon;
    b.landmarks.around(x + 9000, z - 7000, 4000);
    b.landmarks.around(x + 3000, z + 2000, 1000);
    const all = a.landmarks.around(x, z, 6000), byId = (l: Landmark[]) => [...l].sort((p, q) => (p.id < q.id ? -1 : 1));
    expect(all.length).toBeGreaterThan(40);
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    expect(byId(b.landmarks.around(x, z, 6000))).toEqual(byId(all));
    expect(byId(new Simulation('other').landmarks.around(x, z, 6000))).not.toEqual(byId(all));
  });
  test('every one stands in its own biome, off the ground of others and wind rivers', () => {
    for (const seed of seeds) {
      const s = new Simulation(seed), all = s.landmarks.around(0, 0, 7000);
      for (const l of all) {
        const k = landmarkKind(l.kind), top = l.y + heightOf(l.kind);
        if (k.place === 'ground' || k.place === 'water' || k.place === 'marsh') expect(k.home, l.id).toContain(s.land.nameAt(l.x, l.z));
        expect(s.land.ground(l.x, l.z) > 1.9, l.id).toBe(k.place === 'ground');
        for (let y = l.y; y < top; y += 5) expect(s.rivers.at(l.x, l.z, y), l.id).toBe(0);
        for (const o of all) if (o !== l) expect(Math.hypot(o.x - l.x, o.z - l.z), l.id + ' / ' + o.id).toBeGreaterThan(CFG.landmarks.apartWater);
      }
    }
  });
  test('rarer ones are farther apart, about as far as the settings say', () => {
    const reach = 20000, all = seeds.flatMap((seed) => new Simulation(seed).landmarks.around(0, 0, reach)), area = seeds.length * Math.PI * reach ** 2;
    const spacing = (own: Landmark[]) => Math.sqrt(area / own.length);
    const of = (rarity: string) => all.filter((l) => landmarkKind(l.kind).rarity === rarity && landmarkKind(l.kind).place === 'ground' || (rarity !== 'common' && landmarkKind(l.kind).rarity === rarity));
    for (const rarity of ['common', 'rare', 'legendary'] as const) {
      expect(spacing(of(rarity)) / CFG.landmarks.cell[rarity], rarity).toBeGreaterThan(0.85);
      expect(spacing(of(rarity)) / CFG.landmarks.cell[rarity], rarity).toBeLessThan(1.25);
    }
    expect(new Set(all.map((l) => l.kind)).size).toBe(IDS.length);
  });
  test('about one stone bridge in three has a gate tower, never on a much stretched one', () => {
    const all = seeds.flatMap((seed) => new Simulation(seed).landmarks.around(0, 0, 25000)).filter((l) => l.kind === 'bridge'), could = all.filter((l) => Math.abs(l.stretch - 1) <= 0.25), gates = all.filter((l) => l.other);
    expect(gates.length / could.length).toBeGreaterThan(0.2);
    expect(gates.length / could.length).toBeLessThan(0.5);
    for (const l of gates) expect(could).toContain(l);
    for (const kind of IDS) if (!landmarkKind(kind).other) expect(blocksOf({ id: '', kind, x: 0, y: 0, z: 0, turn: 0, stretch: 1, other: true })).toBe(landmarkKind(kind).blocks);
  });
  test('every biome has its own, and something is nearly always near', () => {
    for (const b of BIOMES) expect(IDS.filter((id) => landmarkKind(id).home.includes(b.name)).length, b.name).toBeGreaterThanOrEqual(2);
    let near = 0;
    const s = new Simulation('near');
    for (let i = 0; i < 400; i++) if (s.landmarks.around(Math.cos(i * 2.4) * i * 40, Math.sin(i * 2.4) * i * 40, 1500).some((l) => heightOf(l.kind) > 11)) near++;
    expect(near).toBeGreaterThan(380);
  });
  test('journeys begin in view of one', () => {
    for (let i = 0; i < 12; i++) {
      const s = new Simulation('start ' + i), l = s.landmarks.first!, b = s.balloon;
      expect(l, 'start ' + i).not.toBeNull();
      const d = Math.hypot(l.x - b.x, l.z - b.z), ahead = (-(l.x - b.x) * Math.sin(s.start.yaw) - (l.z - b.z) * Math.cos(s.start.yaw)) / d;
      expect(d).toBeLessThan(1800);
      expect(ahead).toBeGreaterThan(0.8);
    }
  });
  test('they only clear plants away, and nothing grows in them', () => {
    const s = new Simulation('map'), wild = new Plants(s.land, new Stream('map', 'plants')), S = CFG.world.chunk;
    let gone = 0;
    for (let i = -12; i < 12; i++) for (let j = -12; j < 12; j++) {
      const now = s.plants.list(i, j, 'big'), before = wild.list(i, j, 'big').map((p) => JSON.stringify(p));
      gone += before.length - now.length;
      for (const p of now) expect(before).toContain(JSON.stringify(p));
      for (const p of now) for (const l of s.landmarks.around(i * S + p.lx, j * S + p.lz, WIDEST)) expect(solidGap(l, i * S + p.lx, p.y + 0.5, j * S + p.lz)).toBeGreaterThan(0);
    }
    expect(gone).toBeGreaterThan(0);
  });
});

test('models stay within the room the search looks at, and match the solid blocks', () => {
  for (const id of IDS) {
    if (!landmarkKind(id).blocks.length) continue;
    const k = landmarkKind(id), g = k.turns ? blocksGeometry([...k.blocks, ...k.turns.blocks], k.crowns, [...(k.logs ?? []), ...(k.turns.logs ?? [])]) : LANDMARK_GEOMETRY[id];
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(Math.hypot(Math.max(max.x, -min.x) * (k.road ? 1.5 : 1), Math.max(max.z, -min.z)), id).toBeLessThan(WIDEST);
    expect(Math.abs(max.y - heightOf(id)), id).toBeLessThan(1);
  }
});
