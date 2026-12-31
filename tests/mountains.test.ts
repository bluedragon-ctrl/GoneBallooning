import { describe, expect, test } from 'vitest';
import { CFG } from '../src/config';
import { GIANTS, HERDS, SPECIES } from '../src/data/animals';
import { BIOMES, MOUNTAINS, SITES, TRIES_BIG, TRIES_SMALL } from '../src/data/biomes';
import type { PlantKind } from '../src/data/plants';
import { pickHerd } from '../src/sim/animals';
import { patchAt } from '../src/sim/patches';
import { mulberry } from '../src/sim/random';
import { Simulation } from '../src/sim/simulation';
import { snowLineAt, snowLineIn } from '../src/sim/snow';

const S = CFG.world.chunk, worlds = ['1', '2', '3', '4', '5', '6', '7', 'alpha'].map((seed) => new Simulation(seed)), ZONES = BIOMES[MOUNTAINS].patches!;
/** The zone of a place in the mountains, 0 at the top to 3 at the foot, or -1 elsewhere. */
const zoneAt = (s: Simulation, x: number, z: number) => {
  const { biome, h, warm } = s.land.at(x, z);
  return biome[MOUNTAINS] > 0.9 ? patchAt(s.land.noise, ZONES, x, z, h - snowLineIn(warm)) : -1;
};
const places = worlds.flatMap((s) => Array.from({ length: 2500 }, (_, i) => ({ s, x: Math.cos(i * 2.4) * 280 * Math.sqrt(i), z: Math.sin(i * 2.4) * 280 * Math.sqrt(i) })));

test('no land asks for more plants than a chunk has places, or the last ones would never grow', () => {
  for (const land of [...BIOMES, ...SITES]) {
    const asked = (layer: 'big' | 'small') => ('big' in land ? land : land.cover)?.[layer].reduce((sum, { count }) => sum + count, 0) ?? 0;
    expect(asked('big'), land.name).toBeLessThanOrEqual(TRIES_BIG);
    expect(asked('small'), land.name).toBeLessThanOrEqual(TRIES_SMALL);
  }
});

test('the land changes with height: a green foot, high meadows, broken stone, rock, and snow', () => {
  const count = [0, 0, 0, 0], high = [0, 0, 0, 0];
  let white = 0;
  for (const { s, x, z } of places) {
    const zone = zoneAt(s, x, z);
    if (zone < 0) continue;
    const { h, warm } = s.land.at(x, z), above = h - snowLineIn(warm);
    if (h > snowLineAt(s.land, x, z, warm)) { white++; continue; }
    count[zone]++;
    high[zone] += above;
  }
  const all = count.reduce((a, b) => a + b) + white, mean = high.map((v, i) => v / count[i]);
  for (const [i, n] of count.entries()) expect(n / all, 'zone ' + i).toBeGreaterThan(0.04);
  expect((count[2] + count[3]) / all).toBeGreaterThan(0.35);
  expect(white / all).toBeGreaterThan(0.2);
  for (let i = 0; i < 3; i++) expect(mean[i]).toBeGreaterThan(mean[i + 1] + 10);
});

test('each zone has its own plants', () => {
  const grows: Partial<Record<PlantKind, number>>[] = [{}, {}, {}, {}], area = [0, 0, 0, 0], seen = new Set<string>();
  for (const { s, x, z } of places) {
    const cx = Math.floor(x / S), cz = Math.floor(z / S), key = s.seed + cx + ',' + cz;
    if (seen.size > 160 || seen.has(key) || zoneAt(s, x, z) < 0) continue;
    seen.add(key);
    for (let i = 0.5; i < 6; i++) for (let j = 0.5; j < 6; j++) { const zone = zoneAt(s, (cx + i / 6) * S, (cz + j / 6) * S); if (zone >= 0) area[zone]++; }
    for (const layer of ['big', 'small'] as const) for (const p of s.plants.list(cx, cz, layer)) {
      const zone = zoneAt(s, cx * S + p.lx, cz * S + p.lz);
      if (zone >= 0) grows[zone][p.kind] = (grows[zone][p.kind] ?? 0) + 1;
    }
  }
  const n = (zone: number, kind: PlantKind) => grows[zone][kind] ?? 0;
  expect(n(3, 'larch')).toBeGreaterThan(100);
  const per = (zone: number, kind: PlantKind) => n(zone, kind) / area[zone];
  expect(per(3, 'larch')).toBeGreaterThan(per(2, 'larch'));
  expect(per(2, 'dwarfPine')).toBeGreaterThan(per(3, 'dwarfPine'));
  expect(n(2, 'alpenrose')).toBeGreaterThan(50);
  expect(n(1, 'rock')).toBeGreaterThan(100);
  expect(n(0, 'larch') + n(0, 'pine')).toBeLessThan(10);
});

test('flower fields lie in the high meadows too, in alpine colours', () => {
  const fields = new Set(worlds.flatMap((s) => { const out = []; for (let i = -25; i < 25; i++) for (let j = -25; j < 25; j++) out.push(...s.land.flowers.around(i * 520, j * 520).filter((f) => s.land.at(f.x, f.z).biome[MOUNTAINS] > 0.7)); return out; }));
  expect(fields.size).toBeGreaterThan(20);
  expect(new Set([...fields].map((f) => f.colors[0])).size).toBe(4);
});

test('ibex keep to the rocks, deer and foxes to the foot, and marmots sleep at night', () => {
  const r = mulberry(5), share = (hour: number, zone: number, id: string) => Array.from({ length: 3000 }, () => pickHerd(HERDS.mountain, hour, r, zone)).filter((h) => h.includes(id)).length / 3000;
  for (const zone of [0, 1, 2]) expect(share(12, zone, 'ibexBuck')).toBeGreaterThan(0.15);
  expect(share(12, 3, 'ibexBuck')).toBe(0);
  expect(share(12, 0, 'buck')).toBe(0);
  expect(share(12, 3, 'buck')).toBeGreaterThan(0.2);
  expect(share(12, 2, 'marmot')).toBeGreaterThan(0.15);
  for (const zone of [0, 1, 2, 3]) expect(share(23, zone, 'marmot')).toBe(0);
});

test('warmth decides who lives in a land', () => {
  const met = (kinds: Parameters<typeof pickHerd>[0], warm: number, patch?: number) => { const r = mulberry(5); return new Set(Array.from({ length: 3000 }, () => pickHerd(kinds, 12, r, patch, warm)).flat()); };
  for (const [kinds, zone] of [[HERDS.mountain, 1], [HERDS.pine, undefined]] as const) {
    expect(met(kinds, 0.15, zone).has('reindeer')).toBe(true);
    expect(met(kinds, 0.4, zone).has('reindeer')).toBe(false);
  }
  expect(met(HERDS.mountain, 0.4, 0).has('snowGrouse')).toBe(true);
  expect(met(HERDS.mountain, 0.7, 0).has('snowGrouse')).toBe(false);
  expect(met(HERDS.marsh, 0.4).has('mooseBull')).toBe(true);
  expect(met(HERDS.marsh, 0.8).has('mooseBull')).toBe(false);
  // someone lives everywhere, at any hour
  for (const kinds of Object.values(HERDS)) for (const hour of [0, 5, 12, 21]) for (const warm of [0, 0.3, 0.5, 1]) for (const zone of [0, 1, 2, 3]) expect(pickHerd(kinds, hour, mulberry(1), zone, warm).length).toBeGreaterThan(0);
});

describe('the griffin', () => {
  const n = GIANTS.findIndex((g) => g.id === 'griffin'), { round } = SPECIES.griffin.soars!;
  const all = worlds.flatMap((s) => { const out = []; for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) { const p = s.wildlife.giantIn(i, j, n); if (p) out.push({ s, p }); } return out; });
  const meet = (k: number, away: number) => {
    const { s: { seed }, p } = all[k], s = new Simulation(seed), high = s.land.ground(p.x, p.z) + 20;
    s.weatherOverride = 'clear';
    while (s.hour < 9 || s.hour > 10) s.time += 25;
    s.teleport(p.x + away, p.z, Math.max(5, high - s.land.surface(p.x + away, p.z)));
    return { s, p, a: [...s.wildlife.herds].find((h) => h.giant?.id === 'griffin')!.all[0] };
  };
  test('lives on a ledge high in the mountains, and is rare', () => {
    expect(all.length).toBeGreaterThan(3);
    expect(all.length).toBeLessThan(60); // of 800 map cells
    for (const { s, p } of all) {
      const h = s.land.ground(p.x, p.z);
      expect(h).toBeGreaterThan(30);
      expect(Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => s.land.ground(p.x + 38 * Math.cos(i * Math.PI / 4), p.z + 38 * Math.sin(i * Math.PI / 4))))).toBeLessThan(h - 12);
    }
  });
  test('circles around the balloon, never comes close, and goes home to its ledge', () => {
    for (let k = 0; k < Math.min(5, all.length); k++) for (const wind of [0, 5]) {
      const { s, p, a } = meet(k, 110), b = s.balloon;
      let closest = Infinity, flew = 0, lowest = Infinity, landed = false, around = 0, was = NaN, jump = 0;
      Object.assign(b, { y: s.land.ground(p.x, p.z) + 20, vx: 0, vz: wind });
      for (let i = 0; i < 150 / CFG.step && !landed; i++) {
        if (i * CFG.step < 50) b.z += wind * CFG.step;
        else b.vz = 0;
        s.wildlife.mark();
        const flying = !!a.tour;
        s.wildlife.step(b, CFG.step);
        jump = Math.max(jump, Math.hypot(a.x - a.px, a.z - a.pz) / CFG.step);
        if (flying && !a.tour) landed = true;
        if (!a.tour) continue;
        flew += CFG.step;
        closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
        lowest = Math.min(lowest, a.up);
        const to = Math.atan2(a.z - b.z, a.x - b.x);
        if (!a.tour.home && was === was) around += Math.abs(Math.atan2(Math.sin(to - was), Math.cos(to - was)));
        was = to;
      }
      const what = `griffin ${k}, wind ${wind}`;
      expect(landed, what).toBe(true);
      expect(flew, what).toBeGreaterThan(12);
      expect(around, what).toBeGreaterThan(Math.PI * 1.9);
      expect(closest, what).toBeGreaterThan(0.5 * round); // half its span and half the balloon are 11.5 m
      expect(lowest, what).toBeGreaterThan(-0.01);
      expect(jump, what).toBeLessThan(35); // no leaps
      expect(Math.hypot(a.x - p.x, a.z - p.z), what).toBeLessThan(0.01);
    }
  });
  test('rests while the balloon is far away', () => {
    const { s, a } = meet(0, 300);
    for (let i = 0; i < 20 / CFG.step; i++) s.wildlife.step(s.balloon, CFG.step);
    expect(a.state).not.toBe('run');
    expect(a.tour).toBeUndefined();
  });
});
